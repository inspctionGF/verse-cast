import { MEDIA_SOURCES, type MediaCredit, type MediaKind, type MediaSourceId, type OnlineMedia } from '@verse-cast/shared'
import { storeMediaStream } from './assets.js'
import { readSettingsFile, writeSettingsFile } from './settings/file.js'

/** Problème à expliquer à l'opérateur : réseau, clé, média disparu. */
export class LibraryError extends Error {
  override name = 'LibraryError'
  constructor(
    message: string,
    readonly statusCode = 502,
  ) {
    super(message)
  }
}

interface Found {
  media: OnlineMedia
  /** Adresse à télécharger, puis celle à essayer si la première échoue. */
  downloads: string[]
}

type Search = (query: string, kind: MediaKind, page: number, key: string) => Promise<Found[]>

/** Pixabay demande de garder ses réponses 24 heures ; les autres en profitent aussi. */
const CACHE_MS = 24 * 60 * 60_000
const MAX_CACHED_SEARCHES = 200
const SEARCH_TIMEOUT_MS = 20_000
const DOWNLOAD_TIMEOUT_MS = 5 * 60_000
const PER_PAGE = 24
const MAX_VIDEO_SECONDS = 120
const MAX_ORIGINAL_BYTES = 120 * 1024 * 1024
const USER_AGENT = 'VerseCast/1.0 (https://github.com/inspctionGF/verse-cast; logiciel de projection pour eglises)'

const HOSTS: Record<MediaSourceId, RegExp> = {
  commons: /(^|\.)wikimedia\.org$/,
  pexels: /(^|\.)pexels\.com$/,
  pixabay: /(^|\.)pixabay\.com$/,
}

async function getJson<Answer>(url: string, headers: Record<string, string> = {}): Promise<Answer> {
  let response: Response
  try {
    response = await fetch(url, { headers: { 'User-Agent': USER_AGENT, ...headers }, signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS) })
  } catch {
    throw new LibraryError('Pas de connexion à ce site. Vos médias déjà ajoutés restent disponibles.')
  }
  if (response.status === 429) throw new LibraryError('Trop de recherches pour le moment. Réessayez un peu plus tard.', 429)
  // Pixabay répond 400 à une clé fausse.
  if ([400, 401, 403].includes(response.status) && url.includes('pixabay')) throw new LibraryError('Clé Pixabay refusée.', 400)
  if ([401, 403].includes(response.status)) throw new LibraryError('Clé refusée par ce site.', 400)
  if (!response.ok) throw new LibraryError(`Ce site ne répond pas correctement (${response.status}).`)
  return response.json() as Promise<Answer>
}

const plain = (html: string | undefined) =>
  (html ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&(?:quot|#34);/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()

/** Seulement le domaine public et CC0 : aucune mention n'est alors due à l'écran. */
const FREE_ON_COMMONS = 'haswbstatement:P275=Q6938433|P6216=Q19652'

const RETRY_DELAYS_MS = [700, 2000]

interface CommonsInfo {
  url: string
  thumburl?: string
  descriptionurl: string
  mime: string
  size: number
  width: number
  height: number
  duration: number
  derivatives?: Array<{ src: string; type?: string; height: number }>
  extmetadata?: { Artist?: { value?: string } }
}

interface CommonsPage {
  index: number
  pageid: number
  title: string
  imageinfo?: CommonsInfo[]
  videoinfo?: CommonsInfo[]
}

interface CommonsAnswer {
  query?: { pages?: CommonsPage[] }
  error?: { code: string }
}

/** Wikimedia signale ses erreurs dans une réponse 200 : sans ce contrôle, elles passeraient pour « aucun résultat ». */
async function queryCommons(params: URLSearchParams): Promise<CommonsAnswer['query']> {
  for (let attempt = 0; ; attempt += 1) {
    const { query, error } = await getJson<CommonsAnswer>(`https://commons.wikimedia.org/w/api.php?${params}`)
    if (!error) return query
    if (!/busy|ratelimited|maxlag/.test(error.code)) throw new LibraryError('Wikimedia a refusé cette recherche.')
    const delay = RETRY_DELAYS_MS[attempt]
    if (delay === undefined) throw new LibraryError('Wikimedia est trop occupé pour le moment. Réessayez dans une minute.', 503)
    await new Promise((resolve) => setTimeout(resolve, delay))
  }
}

const searchCommons: Search = async (query, kind, page) => {
  const video = kind === 'video'
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    generator: 'search',
    gsrnamespace: '6',
    gsrlimit: String(PER_PAGE * 2),
    gsroffset: String((page - 1) * PER_PAGE * 2),
    gsrsearch: `${query} filetype:${video ? 'video' : 'bitmap'} ${FREE_ON_COMMONS} filew:>${video ? 1200 : 1500}`,
    prop: video ? 'videoinfo' : 'imageinfo',
    [video ? 'viprop' : 'iiprop']: `url|mime|size|extmetadata${video ? '|derivatives' : ''}`,
    [video ? 'viurlwidth' : 'iiurlwidth']: '500',
    [video ? 'viextmetadatafilter' : 'iiextmetadatafilter']: 'Artist',
  })
  const result = await queryCommons(params)
  const pages = (result?.pages ?? []).sort((a, b) => a.index - b.index)
  return pages.flatMap((item): Found[] => {
    const info = (item.videoinfo ?? item.imageinfo)?.[0]
    if (!info?.thumburl || info.width <= info.height || (video && info.duration > MAX_VIDEO_SECONDS)) return []
    const isPicture = /^image\/(jpeg|png|webp)$/.test(info.mime)
    if (!video && !isPicture) return []
    const full = info.width > 1920 ? info.thumburl.replace(/\/500px-/, '/1920px-') : info.url
    // L'original sert de version de plus quand il reste raisonnable : les copies s'arrêtent parfois à 480p.
    const original = /^video\/(webm|mp4)$/.test(info.mime) && info.size <= MAX_ORIGINAL_BYTES ? [{ src: info.url, type: info.mime, height: info.height }] : []
    const playable = [...(info.derivatives ?? []), ...original]
      .filter((file) => /^video\/(webm|mp4)/.test(file.type ?? '') && file.height <= 1100 && file.height >= 470)
      .sort((a, b) => b.height - a.height)
      .map((file) => file.src)
    const downloads = video ? [...new Set(playable)] : [full, info.url]
    if (downloads.length === 0) return []
    return [
      {
        downloads,
        media: {
          id: `commons:${item.pageid}`,
          kind,
          title: item.title.replace(/^File:/, '').replace(/\.\w+$/, ''),
          thumb: info.thumburl,
          width: info.width,
          height: info.height,
          seconds: video ? Math.round(info.duration) : undefined,
          author: plain(info.extmetadata?.Artist?.value).replace(/^(Unknown author)+$/i, '').slice(0, 80) || 'Auteur inconnu',
          pageUrl: info.descriptionurl,
        },
      },
    ]
  })
}

interface PexelsPhoto {
  id: number
  alt?: string
  width: number
  height: number
  photographer: string
  url: string
  src: { original: string; large2x: string; medium: string }
}

interface PexelsVideo {
  id: number
  width: number
  height: number
  duration: number
  image: string
  url: string
  user?: { name?: string }
  video_files: Array<{ link: string; file_type: string; width: number }>
}

const searchPexels: Search = async (query, kind, page, key) => {
  const params = new URLSearchParams({ query, locale: 'fr-FR', orientation: 'landscape', per_page: String(PER_PAGE), page: String(page) })
  const headers = { Authorization: key }
  if (kind === 'image') {
    const { photos = [] } = await getJson<{ photos?: PexelsPhoto[] }>(`https://api.pexels.com/v1/search?${params}`, headers)
    return photos.map((photo): Found => ({
      downloads: [`${photo.src.original}?auto=compress&cs=tinysrgb&w=1920`, photo.src.large2x],
      media: { id: `pexels:photo-${photo.id}`, kind, title: photo.alt || 'Photo', thumb: photo.src.medium, width: photo.width, height: photo.height, author: photo.photographer, pageUrl: photo.url },
    }))
  }
  const { videos = [] } = await getJson<{ videos?: PexelsVideo[] }>(`https://api.pexels.com/v1/videos/search?${params}`, headers)
  return videos.flatMap((video): Found[] => {
    const files = video.video_files.filter((file) => file.file_type === 'video/mp4' && file.width <= 1920).sort((a, b) => b.width - a.width)
    if (files.length === 0 || video.duration > MAX_VIDEO_SECONDS) return []
    return [
      {
        downloads: files.slice(0, 2).map((file) => file.link),
        media: { id: `pexels:video-${video.id}`, kind, title: 'Vidéo', thumb: video.image, width: video.width, height: video.height, seconds: video.duration, author: video.user?.name ?? 'Pexels', pageUrl: video.url },
      },
    ]
  })
}

interface PixabayHit {
  id: number
  tags?: string
  user: string
  pageURL: string
}

interface PixabayImage extends PixabayHit {
  fullHDURL?: string
  largeImageURL?: string
  webformatURL: string
  imageWidth: number
  imageHeight: number
}

interface PixabayVideo extends PixabayHit {
  duration: number
  videos: Record<string, { url: string; width: number; height: number; thumbnail?: string }>
}

const searchPixabay: Search = async (query, kind, page, key) => {
  const params = new URLSearchParams({ key, q: query.slice(0, 100), lang: 'fr', safesearch: 'true', per_page: String(PER_PAGE), page: String(page) })
  const title = (hit: PixabayHit) => String(hit.tags ?? '').split(',').slice(0, 3).join(',') || 'Pixabay'
  if (kind === 'image') {
    params.set('orientation', 'horizontal')
    const { hits = [] } = await getJson<{ hits?: PixabayImage[] }>(`https://pixabay.com/api/?${params}`)
    return hits.map((hit): Found => ({
      downloads: [hit.fullHDURL, hit.largeImageURL].filter((url): url is string => Boolean(url)),
      media: { id: `pixabay:image-${hit.id}`, kind, title: title(hit), thumb: hit.webformatURL, width: hit.imageWidth, height: hit.imageHeight, author: hit.user, pageUrl: hit.pageURL },
    }))
  }
  const { hits = [] } = await getJson<{ hits?: PixabayVideo[] }>(`https://pixabay.com/api/videos/?${params}`)
  return hits.flatMap((hit): Found[] => {
    const files = Object.values(hit.videos)
      .filter((file) => file.url && file.width <= 1920 && file.width > file.height)
      .sort((a, b) => b.width - a.width)
    if (files.length === 0 || hit.duration > MAX_VIDEO_SECONDS) return []
    return [
      {
        downloads: files.slice(0, 2).map((file) => file.url),
        media: { id: `pixabay:video-${hit.id}`, kind, title: title(hit), thumb: files[0]!.thumbnail ?? '', width: files[0]!.width, height: files[0]!.height, seconds: hit.duration, author: hit.user, pageUrl: hit.pageURL },
      },
    ]
  })
}

const SEARCHES: Record<MediaSourceId, Search> = { commons: searchCommons, pexels: searchPexels, pixabay: searchPixabay }

const searches = new Map<string, { at: number; found: Found[] }>()

const sourceOf = (id: MediaSourceId) => MEDIA_SOURCES.find((source) => source.id === id)!

export function listLibrarySources(): Array<{ id: MediaSourceId; ready: boolean }> {
  const keys = readSettingsFile().mediaKeys ?? {}
  return MEDIA_SOURCES.map((source) => ({ id: source.id, ready: !source.keyUrl || Boolean(keys[source.id]) }))
}

/** Enregistre une clé après l'avoir essayée ; `null` l'oublie. La clé ne ressort jamais du serveur. */
export async function setLibraryKey(id: MediaSourceId, key: string | null): Promise<void> {
  if (key) await SEARCHES[id]('nature', 'image', 1, key)
  const settings = readSettingsFile()
  writeSettingsFile({ ...settings, mediaKeys: { ...settings.mediaKeys, [id]: key ?? undefined } })
}

export async function searchLibrary(id: MediaSourceId, query: string, kind: MediaKind, page: number): Promise<OnlineMedia[]> {
  const cacheKey = [id, kind, page, query.toLowerCase()].join('|')
  const cached = searches.get(cacheKey)
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.found.map((item) => item.media)

  const key = readSettingsFile().mediaKeys?.[id] ?? ''
  if (sourceOf(id).keyUrl && !key) throw new LibraryError(`Ajoutez d’abord votre clé ${sourceOf(id).label}.`, 400)
  const found = await SEARCHES[id](query, kind, page, key)
  searches.set(cacheKey, { at: Date.now(), found })
  if (searches.size > MAX_CACHED_SEARCHES) searches.delete(searches.keys().next().value!)
  return found.map((item) => item.media)
}

/** Télécharge un résultat dans la médiathèque. Seul un média déjà trouvé peut l'être : aucune adresse ne vient du client. */
export async function importFromLibrary(mediaId: string): Promise<string> {
  const item = [...searches.values()].flatMap((search) => search.found).find((entry) => entry.media.id === mediaId)
  if (!item) throw new LibraryError('Relancez la recherche avant de choisir ce média.', 404)
  const { media, downloads } = item
  const id = media.id.split(':')[0] as MediaSourceId
  const credit: MediaCredit = { author: media.author, source: sourceOf(id).label, url: media.pageUrl }
  let failure: unknown
  for (const url of downloads) {
    try {
      const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) })
      const { protocol, hostname } = new URL(response.url || url)
      if (protocol !== 'https:' || !HOSTS[id].test(hostname)) throw new LibraryError('Adresse de téléchargement inattendue.')
      if (!response.ok || !response.body) throw new LibraryError(`Téléchargement refusé (${response.status}).`)
      return await storeMediaStream(response.body, { name: media.title, type: response.headers.get('content-type') ?? '', credit })
    } catch (error) {
      failure = error
    }
  }
  throw failure instanceof LibraryError ? failure : new LibraryError(failure instanceof Error && failure.name === 'MediaError' ? failure.message : 'Téléchargement interrompu. Vérifiez la connexion.')
}
