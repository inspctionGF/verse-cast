import type {
  BibleImportResult,
  CatalogBible,
  CatalogBibleItem,
  CatalogImportRequest,
  CatalogImportResponse,
  CatalogManifest,
  CatalogResponse,
  CatalogSongbook,
  CatalogSongbookItem,
  SongbookImportResult,
} from '@verse-cast/shared'
import { listSongbooks, importSongbookFile } from './songs/songbooks.js'
import { listExtraTranslations } from './bibles/extra.js'
import { importBibleFile } from './bibles/importer.js'
import { listTranslations } from './db.js'

const DEFAULT_CATALOG_URL = 'https://versecast.tech/catalogue/'
const CACHE_MS = 60_000
const MAX_FILE_BYTES = 100 * 1024 * 1024

let cache: { at: number; href: string; manifest: CatalogManifest } | null = null

const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()

export function getCatalogUrl(): string {
  return process.env.CATALOG_URL?.trim() || DEFAULT_CATALOG_URL
}

export function clearCatalogCache(): void {
  cache = null
}

function manifestUrlFor(raw: string): URL {
  if (/\.json(?:$|\?)/i.test(raw)) return new URL(raw)
  return new URL('index.json', raw.endsWith('/') ? raw : `${raw}/`)
}

function safeRelativeFile(file: string): boolean {
  if (!file || /^[a-z][a-z0-9+.-]*:/i.test(file) || file.startsWith('/') || file.startsWith('\\')) return false
  return !file.split(/[\\/]/).some((part) => part === '' || part === '.' || part === '..')
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.trunc(value) : 0
}

function readSongbook(raw: unknown): CatalogSongbook | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const id = text(item.id)
  const name = text(item.name)
  const file = text(item.file)
  if (!id || !name || !file || !safeRelativeFile(file)) return null
  return {
    id,
    name,
    abbreviation: text(item.abbreviation),
    language: text(item.language),
    songs: count(item.songs),
    size: count(item.size),
    file,
    filename: text(item.filename) ?? file.split('/').pop()!,
  }
}

function readBible(raw: unknown): CatalogBible | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const id = text(item.id)
  const code = text(item.code)
  const name = text(item.name)
  const file = text(item.file)
  if (!id || !code || !name || !file || !safeRelativeFile(file)) return null
  return {
    id,
    code,
    name,
    language: text(item.language) ?? 'fr',
    books: count(item.books),
    verses: count(item.verses),
    size: count(item.size),
    file,
    filename: text(item.filename) ?? file.split('/').pop()!,
  }
}

function parseManifest(data: unknown): CatalogManifest {
  if (!data || typeof data !== 'object') throw new Error('Le catalogue en ligne est illisible.')
  const raw = data as Record<string, unknown>
  if (raw.version !== 1 || !Array.isArray(raw.songbooks) || !Array.isArray(raw.bibles)) {
    throw new Error('Le catalogue en ligne est illisible.')
  }
  return {
    version: 1,
    updatedAt: text(raw.updatedAt),
    songbooks: raw.songbooks.map(readSongbook).filter((item): item is CatalogSongbook => item !== null),
    bibles: raw.bibles.map(readBible).filter((item): item is CatalogBible => item !== null),
  }
}

async function fetchManifest(force = false): Promise<{ manifest: CatalogManifest; manifestUrl: URL }> {
  const manifestUrl = manifestUrlFor(getCatalogUrl())
  if (!force && cache && cache.href === manifestUrl.href && Date.now() - cache.at < CACHE_MS) {
    return { manifest: cache.manifest, manifestUrl }
  }
  let response: Response
  try {
    response = await fetch(manifestUrl, { signal: AbortSignal.timeout(10_000), headers: { accept: 'application/json, */*;q=0.8' } })
  } catch {
    throw new Error('Le catalogue en ligne est injoignable pour le moment.')
  }
  // Le site répond par une page HTML (404 ou 406) quand le dossier catalogue/ n'y est pas publié.
  if (response.status === 404 || response.status === 406 || response.headers.get('content-type')?.includes('text/html')) {
    console.warn(`[verse-cast:catalogue] Aucun catalogue publié à ${manifestUrl.href}`)
    throw new Error('Le catalogue en ligne n’est pas encore disponible.')
  }
  if (!response.ok) throw new Error('Le catalogue en ligne est indisponible pour le moment.')
  const manifest = parseManifest(await response.json().catch(() => null))
  cache = { at: Date.now(), href: manifestUrl.href, manifest }
  return { manifest, manifestUrl }
}

export async function getCatalog(): Promise<CatalogResponse> {
  let manifestUrl: URL
  try {
    manifestUrl = manifestUrlFor(getCatalogUrl())
  } catch {
    return { configured: false, url: null, songbooks: [], bibles: [], error: 'Adresse du catalogue invalide.' }
  }
  try {
    const { manifest } = await fetchManifest()
    const books = listSongbooks()
    const bookFiles = new Set(books.flatMap((book) => (book.sourceFile ? [book.sourceFile.toLowerCase()] : [])))
    const bookNames = new Set(books.map((book) => fold(book.name)))
    const translationCodes = new Set(listTranslations().map((translation) => translation.code))
    const bibleFiles = new Set(listExtraTranslations().flatMap((item) => (item.sourceFile ? [item.sourceFile.toLowerCase()] : [])))
    const songbooks: CatalogSongbookItem[] = manifest.songbooks.map((item) => ({
      ...item,
      installed: bookFiles.has(item.filename.toLowerCase()) || bookNames.has(fold(item.name)),
    }))
    const bibles: CatalogBibleItem[] = manifest.bibles.map((item) => ({
      ...item,
      installed: translationCodes.has(item.code) || bibleFiles.has(item.filename.toLowerCase()),
    }))
    return { configured: true, url: manifestUrl.href, updatedAt: manifest.updatedAt, songbooks, bibles }
  } catch (error) {
    return {
      configured: true,
      url: null,
      songbooks: [],
      bibles: [],
      error: error instanceof Error ? error.message : 'Catalogue en ligne injoignable.',
    }
  }
}

async function downloadFile(manifestUrl: URL, file: string): Promise<Buffer> {
  if (!safeRelativeFile(file)) throw new Error('Chemin de fichier invalide dans le catalogue.')
  const url = new URL(file, manifestUrl)
  if (url.origin !== manifestUrl.origin) throw new Error('Chemin de fichier invalide dans le catalogue.')
  let response: Response
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(60_000) })
  } catch {
    throw new Error('Téléchargement impossible. Vérifiez la connexion.')
  }
  if (!response.ok) throw new Error(`Téléchargement impossible (HTTP ${response.status}).`)
  const length = Number(response.headers.get('content-length') ?? '0')
  if (length > MAX_FILE_BYTES) throw new Error('Fichier trop volumineux.')
  const bytes = Buffer.from(await response.arrayBuffer())
  if (bytes.length > MAX_FILE_BYTES) throw new Error('Fichier trop volumineux.')
  return bytes
}

export async function importCatalogItems(request: CatalogImportRequest): Promise<CatalogImportResponse> {
  const { manifest, manifestUrl } = await fetchManifest(true)
  const songbookIds = [...new Set(request.songbooks ?? [])]
  const bibleIds = [...new Set(request.bibles ?? [])]
  const songbooks: SongbookImportResult[] = []
  const bibles: BibleImportResult[] = []
  const knownSongbooks = new Map(manifest.songbooks.map((item) => [item.id, item]))
  const knownBibles = new Map(manifest.bibles.map((item) => [item.id, item]))

  for (const id of songbookIds) {
    const item = knownSongbooks.get(id)
    if (!item) {
      songbooks.push({ filename: id, imported: 0, linked: 0, alreadyPresent: 0, error: 'Recueil introuvable dans le catalogue.' })
      continue
    }
    try {
      songbooks.push(importSongbookFile(item.filename, await downloadFile(manifestUrl, item.file)))
    } catch (error) {
      songbooks.push({
        filename: item.filename,
        imported: 0,
        linked: 0,
        alreadyPresent: 0,
        error: error instanceof Error ? error.message : 'Téléchargement impossible.',
      })
    }
  }

  for (const id of bibleIds) {
    const item = knownBibles.get(id)
    if (!item) {
      bibles.push({ filename: id, status: 'error', message: 'Traduction introuvable dans le catalogue.' })
      continue
    }
    try {
      bibles.push(importBibleFile(item.filename, await downloadFile(manifestUrl, item.file)))
    } catch (error) {
      bibles.push({ filename: item.filename, status: 'error', message: error instanceof Error ? error.message : 'Téléchargement impossible.' })
    }
  }

  return { songbooks, bibles }
}
