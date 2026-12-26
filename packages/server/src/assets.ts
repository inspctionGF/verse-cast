import { createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { basename, extname, join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { isVideoUrl, type MediaCredit, type MediaItem } from '@verse-cast/shared'
import { getAssetsPath, getBundledMediaPath, getSessionPath } from './paths.js'
import { readSettingsFile } from './settings/file.js'
import { getAgenda, listAgendas } from './settings/agendas.js'

const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'])
const MAX_BYTES = 5 * 1024 * 1024
const MAX_IMAGE_BYTES = 30 * 1024 * 1024
const MAX_VIDEO_BYTES = 300 * 1024 * 1024
/** Noms d'origine : les fichiers sont renommés pour ne jamais s'écraser. */
const NAMES_FILE = 'noms.json'

const BUNDLED_NAMES: Record<string, string> = {
  aube: 'Aube',
  lumiere: 'Lumière',
  nuit: 'Nuit',
  parchemin: 'Parchemin',
  scintillement: 'Scintillement',
  soie: 'Soie',
  vitrail: 'Vitrail',
}

const isMedia = (file: string) => IMAGE_EXT.has(extname(file).toLowerCase()) || isVideoUrl(file)

interface MediaNote {
  name: string
  credit?: MediaCredit
}

function readNames(): Record<string, MediaNote> {
  try {
    const stored = JSON.parse(readFileSync(join(getAssetsPath(), NAMES_FILE), 'utf8')) as Record<string, string | MediaNote>
    return Object.fromEntries(Object.entries(stored).map(([file, note]) => [file, typeof note === 'string' ? { name: note } : note]))
  } catch {
    return {}
  }
}

const writeNames = (names: Record<string, MediaNote>) =>
  writeFileSync(join(getAssetsPath(), NAMES_FILE), JSON.stringify(names, null, 2), 'utf8')

const uniqueName = (ext: string) => `${Date.now()}-${randomBytes(4).toString('hex')}${ext}`
const cleanName = (filename: string) => basename(filename.replace(/[\\/]/g, ' '), extname(filename)).trim().slice(0, 80) || 'Média'

/** Fichier refusé, avec la raison à montrer. */
export class MediaError extends Error {
  override name = 'MediaError'
}

/** Le contenu décide du format, pas le nom : une page d'erreur enregistrée en .mp4 ne s'afficherait jamais. */
function sniffExtension(head: Buffer): string | null {
  const text = head.toString('latin1')
  if (head.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return '.png'
  if (head.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return '.jpg'
  if (text.startsWith('GIF8')) return '.gif'
  if (text.startsWith('RIFF') && text.slice(8, 12) === 'WEBP') return '.webp'
  if (head.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return '.webm'
  if (text.slice(4, 8) === 'ftyp') return text.slice(8, 12) === 'qt  ' ? null : '.mp4'
  if (/^\uFEFF?\s*(<\?xml|<!--|<svg)/.test(head.toString('utf8')) && /<svg/i.test(head.toString('utf8'))) return '.svg'
  return null
}

/** Copie un média sur le disque au fil de sa réception, sans le garder en mémoire. */
export async function storeMediaStream(
  source: AsyncIterable<Uint8Array>,
  { name, credit }: { name: string; type?: string; credit?: MediaCredit },
): Promise<string> {
  const directory = getAssetsPath()
  mkdirSync(directory, { recursive: true })
  const partial = join(directory, uniqueName('.partiel'))
  let head = Buffer.alloc(0)
  let size = 0
  try {
    const measured = async function* () {
      for await (const chunk of source) {
        const bytes = Buffer.from(chunk)
        size += bytes.length
        if (size > MAX_VIDEO_BYTES) throw new MediaError('Fichier trop volumineux (maximum 300 Mo).')
        if (head.length < 1024) head = Buffer.concat([head, bytes.subarray(0, 1024)])
        yield bytes
      }
    }
    await pipeline(measured, createWriteStream(partial))
    const ext = sniffExtension(head)
    if (!ext) throw new MediaError('Format non pris en charge. Utilisez une image, ou une vidéo MP4 ou WebM.')
    if (!isVideoUrl(ext) && size > MAX_IMAGE_BYTES) throw new MediaError('Image trop volumineuse (maximum 30 Mo).')
    const file = uniqueName(ext)
    renameSync(partial, join(directory, file))
    writeNames({ ...readNames(), [file]: { name: cleanName(name), credit } })
    return `/uploads/${file}`
  } finally {
    rmSync(partial, { force: true })
  }
}

export function saveAsset(filename: string, base64Data: string): { url: string; filename: string } {
  const ext = extname(filename).toLowerCase()
  if (!IMAGE_EXT.has(ext)) {
    throw new Error('Format d\'image non supporté.')
  }
  const buffer = Buffer.from(base64Data, 'base64')
  if (buffer.length > MAX_BYTES) {
    throw new Error('Image trop volumineuse (max 5 Mo).')
  }

  const safeName = uniqueName(ext)
  mkdirSync(getAssetsPath(), { recursive: true })
  writeFileSync(join(getAssetsPath(), safeName), buffer)
  writeNames({ ...readNames(), [safeName]: { name: cleanName(filename) } })
  return { url: `/uploads/${safeName}`, filename: safeName }
}

/** Fichier importé derrière une adresse « /uploads/… », avec son nom d'origine. */
export function findUpload(url: string): { path: string; name: string; credit?: MediaCredit; size: number } | null {
  const file = basename(url)
  const path = join(getAssetsPath(), file)
  if (url !== `/uploads/${file}` || !isMedia(file) || !existsSync(path)) return null
  const note = readNames()[file]
  return { path, name: note?.name ?? 'Image', credit: note?.credit, size: statSync(path).size }
}

/** Média importé ou fourni, toujours sur le disque. */
export const mediaExists = (url: string): boolean =>
  findUpload(url) !== null || (url === `/fonds/${basename(url)}` && existsSync(join(getBundledMediaPath(), basename(url))))

export const listUploads = (): string[] =>
  existsSync(getAssetsPath()) ? readdirSync(getAssetsPath()).filter(isMedia).map((file) => `/uploads/${file}`) : []

let liveMedia: () => string[] = () => []

/** Le programme n'est pas enregistré sur le disque : le serveur indique lui-même les médias à l'antenne. */
export function setLiveMediaSource(source: () => string[]): void {
  liveMedia = source
}

/** Thèmes et sorties qui se servent d'une image. */
function mediaUsers(): Array<{ label: string; content: string }> {
  const { customThemes, stages = [], stageThemeDrafts = [], themeDraft } = readSettingsFile()
  const stageName = (id: string) => stages.find((stage) => stage.id === id)?.name ?? id
  return [
    { label: 'l’antenne', content: JSON.stringify(liveMedia()) },
    ...customThemes.map((preset) => ({ label: `thème « ${preset.name} »`, content: JSON.stringify(preset.theme) })),
    ...stages.map((stage) => ({ label: `sortie « ${stage.name} »`, content: JSON.stringify(stage) })),
    ...stageThemeDrafts.map((draft) => ({ label: `brouillon de « ${stageName(draft.stageId)} »`, content: JSON.stringify(draft.theme) })),
    ...listAgendas().map(({ id, name }) => ({ label: `service « ${name} »`, content: JSON.stringify(getAgenda(id)?.items ?? []) })),
    ...(existsSync(getSessionPath()) ? [{ label: 'déroulé en cours', content: readFileSync(getSessionPath(), 'utf8') }] : []),
    ...(themeDraft ? [{ label: 'brouillon de thème', content: JSON.stringify(themeDraft.theme) }] : []),
  ]
}

export function listMedia(): MediaItem[] {
  const uploads = existsSync(getAssetsPath()) ? readdirSync(getAssetsPath()).filter(isMedia) : []
  const names = readNames()
  const users = mediaUsers()
  const own = uploads.map((file) => {
    const { size, mtimeMs } = statSync(join(getAssetsPath(), file))
    return {
      url: `/uploads/${file}`,
      name: names[file]?.name ?? 'Image',
      kind: isVideoUrl(file) ? ('video' as const) : ('image' as const),
      credit: names[file]?.credit,
      bundled: false,
      size,
      addedAt: mtimeMs,
      usedBy: users.filter((user) => user.content.includes(file)).map((user) => user.label),
    }
  })
  const bundled = existsSync(getBundledMediaPath()) ? readdirSync(getBundledMediaPath()).filter(isMedia).sort() : []
  return [
    ...own.sort((a, b) => b.addedAt - a.addedAt),
    ...bundled.map((file) => {
      const key = basename(file, extname(file))
      return { url: `/fonds/${file}`, name: BUNDLED_NAMES[key] ?? key, kind: isVideoUrl(file) ? ('video' as const) : ('image' as const), bundled: true, size: 0, addedAt: 0, usedBy: [] }
    }),
  ]
}

/** Supprime des images importées. Une image utilisée est gardée : un écran perdrait son fond. */
export function deleteMedia(urls?: string[]): { deleted: number; kept: number } {
  const targets = listMedia().filter((item) => !item.bundled && (!urls || urls.includes(item.url)))
  const removable = targets.filter((item) => item.usedBy.length === 0)
  const names = readNames()
  for (const { url } of removable) {
    const file = basename(url)
    unlinkSync(join(getAssetsPath(), file))
    delete names[file]
  }
  if (removable.length > 0) writeNames(names)
  return { deleted: removable.length, kept: targets.length - removable.length }
}

export function assetsDirectoryReady(): boolean {
  mkdirSync(getAssetsPath(), { recursive: true })
  return true
}
