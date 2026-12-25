import { createHash, randomUUID } from 'node:crypto'
import { createReadStream, createWriteStream, existsSync, mkdtempSync, rmSync } from 'node:fs'
import { open, readFile, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import type { Readable } from 'node:stream'
import { ZipFile as ZipWriter } from 'yazl'
import { openPromise, type Entry, type ZipFile } from 'yauzl'
import { z } from 'zod'
import {
  normalizeAgendaFile,
  SERVICE_FILE_FORMAT,
  SERVICE_FILE_VERSION,
  type AgendaExport,
  type ServiceAgenda,
  type ServiceFileManifest,
  type ServiceFileMedia,
  type ServiceFilePreview,
  type ServiceOpenMode,
  type ThemePreset,
} from '@verse-cast/shared'
import { findUpload, listUploads, storeMediaStream } from '../assets.js'
import { listTranslations } from '../db.js'
import { themeConfigSchema } from '../routes/schemas.js'
import { findAgendaTwin } from '../settings/agendas.js'
import { getStageRegistry } from '../settings/stages.js'
import { listThemePresets, saveCustomTheme } from '../settings/themes.js'
import { bundleAgenda, bundledSongs, importAgendaBundle } from '../songs/agenda-bundle.js'
import { getSong } from '../songs/store.js'

const MANIFEST = 'service.json'
const MAX_FILE_BYTES = 2 * 1024 ** 3
const MAX_MANIFEST_BYTES = 20 * 1024 ** 2
const MAX_MEDIA = 200
const PENDING_MS = 30 * 60_000

/** Fichier refusé, avec la raison à montrer. */
export class ServiceFileError extends Error {
  override name = 'ServiceFileError'
}

const customThemes = () => listThemePresets().filter((preset) => preset.id.startsWith('custom-'))

// --- Écriture --------------------------------------------------------------------------------

interface ServiceContents {
  manifest: ServiceFileManifest
  files: Array<{ path: string; file: string; size: number }>
}

/** Agenda, chants cités, thèmes personnalisés des sorties, et médias du service et de ces thèmes. */
export function collectService(agenda: ServiceAgenda): ServiceContents {
  const { songs = [], ...rest }: AgendaExport = bundleAgenda(agenda)
  const used = new Set(getStageRegistry().stages.map((stage) => stage.themeId))
  const themes = customThemes().filter((preset) => used.has(preset.id))
  const content = JSON.stringify([themes, rest.items])
  const media: ServiceFileMedia[] = []
  const files: ServiceContents['files'] = []
  for (const url of listUploads()) {
    const upload = content.includes(JSON.stringify(url)) ? findUpload(url) : null
    if (!upload) continue
    const file = `medias/${media.length + 1}${extname(url)}`
    media.push({ file, url, name: upload.name, credit: upload.credit })
    files.push({ path: upload.path, file, size: upload.size })
  }
  return {
    manifest: { format: SERVICE_FILE_FORMAT, version: SERVICE_FILE_VERSION, agenda: rest, songs, themes, media },
    files,
  }
}

export function writeServiceFile({ manifest, files }: ServiceContents): Readable {
  const zip = new ZipWriter()
  const output = zip.outputStream as Readable
  zip.on('error', (error) => output.destroy(error as Error))
  zip.addBuffer(Buffer.from(JSON.stringify(manifest, null, 2)), MANIFEST)
  // Images et vidéos sont déjà compressées.
  for (const { path, file } of files) zip.addFile(path, file, { compress: false })
  zip.end()
  return output
}

// --- Lecture ---------------------------------------------------------------------------------

const manifestSchema = z.object({
  format: z.literal(SERVICE_FILE_FORMAT),
  version: z.number().int().min(1),
  agenda: z.unknown(),
  songs: bundledSongs.default([]),
  themes: z
    .array(z.object({ id: z.string().max(100), name: z.string().trim().min(1).max(100), theme: themeConfigSchema }))
    .max(100)
    .default([]),
  media: z
    .array(
      z.object({
        file: z.string().min(1).max(200),
        url: z.string().regex(/^\/uploads\/[\w.-]+$/),
        name: z.string().max(260),
        credit: z.object({ author: z.string().max(200), source: z.string().max(200), url: z.string().max(500).startsWith('https://') }).optional(),
      }),
    )
    .max(MAX_MEDIA)
    .default([]),
})

type OpenManifest = Omit<z.infer<typeof manifestSchema>, 'agenda'> & { agenda: ServiceAgenda }

interface Pending {
  directory: string
  path: string
  isArchive: boolean
  manifest: OpenManifest
  timer: NodeJS.Timeout
}

const pending = new Map<string, Pending>()

export function discardServiceFile(token: string): void {
  const item = pending.get(token)
  if (!item) return
  clearTimeout(item.timer)
  pending.delete(token)
  rmSync(item.directory, { recursive: true, force: true })
}

export function discardAllServiceFiles(): void {
  for (const token of [...pending.keys()]) discardServiceFile(token)
}

/** Du HTML ou du CSS libre s'exécuterait dans la régie : un fichier reçu n'en apporte jamais. */
function withoutCode<T>(value: T): T {
  return JSON.parse(JSON.stringify(value, (key, item) => (key === 'customHtml' || key === 'customCss' ? undefined : item))) as T
}

async function withArchive<T>(path: string, use: (zip: ZipFile) => Promise<T>): Promise<T> {
  const zip = await openPromise(path, { autoClose: false })
  try {
    return await use(zip)
  } finally {
    zip.close()
  }
}

async function readArchiveManifest(zip: ZipFile): Promise<unknown> {
  for await (const entry of zip.eachEntry()) {
    if (entry.fileName !== MANIFEST) continue
    if (entry.uncompressedSize > MAX_MANIFEST_BYTES) throw new ServiceFileError('Ce fichier de service est anormalement gros.')
    const chunks: Buffer[] = []
    for await (const chunk of await zip.openReadStreamPromise(entry)) chunks.push(chunk as Buffer)
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  }
  throw new ServiceFileError('Ce fichier n’est pas un service VerseCast.')
}

/** Un ancien agenda .json se lit comme un service sans thème ni média. */
function fromAgendaJson(raw: unknown) {
  const { songs, ...agenda } = (raw ?? {}) as Record<string, unknown>
  return { format: SERVICE_FILE_FORMAT, version: 1, agenda, songs }
}

async function readManifest(path: string, isArchive: boolean): Promise<OpenManifest> {
  let raw: unknown
  try {
    if (!isArchive && (await stat(path)).size > MAX_MANIFEST_BYTES) throw new Error('trop gros')
    raw = isArchive ? await withArchive(path, readArchiveManifest) : fromAgendaJson(JSON.parse(await readFile(path, 'utf8')))
  } catch (error) {
    if (error instanceof ServiceFileError) throw error
    throw new ServiceFileError('Fichier illisible ou incomplet. Demandez à le recevoir de nouveau.')
  }
  if (Number((raw as { version?: unknown } | null)?.version) > SERVICE_FILE_VERSION) {
    throw new ServiceFileError('Ce fichier vient d’une version plus récente de VerseCast. Mettez l’application à jour.')
  }
  const parsed = manifestSchema.safeParse(raw)
  const agenda = parsed.success ? normalizeAgendaFile(parsed.data.agenda) : null
  if (!parsed.success || !agenda) throw new ServiceFileError('Ce fichier n’est pas un service VerseCast, ou il est abîmé.')
  return { ...parsed.data, agenda, themes: withoutCode(parsed.data.themes) }
}

async function measureMedia(path: string, manifest: OpenManifest): Promise<number> {
  if (manifest.media.length === 0) return 0
  const wanted = new Set(manifest.media.map((item) => item.file))
  const total = await withArchive(path, async (zip) => {
    let bytes = 0
    for await (const entry of zip.eachEntry()) if (wanted.delete(entry.fileName)) bytes += entry.uncompressedSize
    return bytes
  })
  if (wanted.size > 0) throw new ServiceFileError('Il manque des médias dans ce fichier. Demandez à le recevoir de nouveau.')
  return total
}

function describe(token: string, { agenda, songs, themes, media }: OpenManifest, mediaBytes: number): ServiceFilePreview {
  const local = (id: string) => getSong(id)
  const packed = new Set(songs.map((song) => song.id))
  const cited = new Map(agenda.items.flatMap((item) => (item.song ? [[item.song.id, item.reference] as const] : [])))
  const installed = new Set(listTranslations().map((translation) => translation.code))
  const translations = agenda.items.flatMap((item) =>
    item.song || item.card || item.kind ? [] : [item.translation, ...(item.dual && item.secondaryTranslation ? [item.secondaryTranslation] : [])],
  )
  const twin = findAgendaTwin(agenda)
  return {
    token,
    name: agenda.name,
    description: agenda.description,
    itemCount: agenda.items.filter((item) => item.kind !== 'section').length,
    newSongs: songs.filter((song) => !local(song.id)).length,
    differentSongs: songs
      .filter((song) => local(song.id) && (local(song.id)!.title !== song.title.trim() || local(song.id)!.lyrics !== song.lyrics.trim()))
      .map((song) => song.title),
    missingSongs: [...cited].filter(([id]) => !packed.has(id) && !local(id)).map(([, reference]) => reference),
    newThemes: themes.filter((preset) => !isKnownTheme(preset)).map((preset) => preset.name),
    mediaCount: media.length,
    mediaBytes,
    missingTranslations: [...new Set(translations)].filter((code) => !installed.has(code)),
    existing: twin && { id: twin.id, name: twin.name, itemCount: twin.items.length, updatedAt: twin.updatedAt },
  }
}

/** Reçoit un fichier, le vérifie et décrit son contenu. Rien n'est ajouté avant `openServiceFile`. */
export async function receiveServiceFile(source: AsyncIterable<Uint8Array>): Promise<ServiceFilePreview> {
  const directory = mkdtempSync(join(tmpdir(), 'versecast-service-'))
  try {
    const path = join(directory, 'recu')
    let size = 0
    await pipeline(async function* () {
      for await (const chunk of source) {
        size += chunk.length
        if (size > MAX_FILE_BYTES) throw new ServiceFileError('Fichier trop volumineux (maximum 2 Go).')
        yield chunk
      }
    }, createWriteStream(path))

    const handle = await open(path)
    const { buffer } = await handle.read(Buffer.alloc(4), 0, 4, 0).finally(() => handle.close())
    const isArchive = buffer.toString('latin1').startsWith('PK')
    const manifest = await readManifest(path, isArchive)
    const token = randomUUID()
    const preview = describe(token, manifest, isArchive ? await measureMedia(path, manifest) : 0)
    const timer = setTimeout(() => discardServiceFile(token), PENDING_MS)
    timer.unref()
    pending.set(token, { directory, path, isArchive, manifest, timer })
    return preview
  } catch (error) {
    rmSync(directory, { recursive: true, force: true })
    throw error
  }
}

// --- Ouverture -------------------------------------------------------------------------------

async function digest(source: AsyncIterable<unknown>): Promise<string> {
  const hash = createHash('sha256')
  for await (const chunk of source) hash.update(chunk as Buffer)
  return hash.digest('hex')
}

/** Média identique déjà dans la médiathèque, pour ne pas l'ajouter à chaque ouverture. */
async function findSameUpload(zip: ZipFile, entry: Entry): Promise<string | null> {
  const candidates = listUploads().filter((url) => findUpload(url)?.size === entry.uncompressedSize)
  if (candidates.length === 0) return null
  const expected = await digest(await zip.openReadStreamPromise(entry))
  for (const url of candidates) {
    if ((await digest(createReadStream(findUpload(url)!.path))) === expected) return url
  }
  return null
}

/** Copie les médias utiles et donne, pour chaque ancienne adresse, celle d'ici. */
async function adoptMedia(path: string, media: OpenManifest['media']): Promise<Map<string, string>> {
  const urls = new Map<string, string>()
  if (media.length === 0) return urls
  const wanted = new Map(media.map((item) => [item.file, item]))
  await withArchive(path, async (zip) => {
    for await (const entry of zip.eachEntry()) {
      const item = wanted.get(entry.fileName)
      if (!item) continue
      const url =
        (await findSameUpload(zip, entry)) ??
        (await storeMediaStream(await zip.openReadStreamPromise(entry), {
          name: `${item.name}${extname(item.file)}`,
          credit: item.credit,
        }))
      urls.set(item.url, url)
    }
  })
  return urls
}

/** Déjà ici : même identifiant, ou même nom après une ouverture précédente. Il n'est jamais écrasé. */
const isKnownTheme = ({ id, name }: Pick<ThemePreset, 'id' | 'name'>) =>
  customThemes().some((preset) => preset.id === id || preset.name.trim().toLowerCase() === name.toLowerCase())

const useLocalMedia = <T>(value: T, urls: Map<string, string>): T => {
  let content = JSON.stringify(value)
  for (const [from, to] of urls) content = content.replaceAll(JSON.stringify(from), JSON.stringify(to))
  return JSON.parse(content) as T
}

/** Les nouveaux thèmes rejoignent la galerie ; aucune sortie ne change d'apparence. */
export async function openServiceFile(token: string, mode: ServiceOpenMode): Promise<ServiceAgenda> {
  const item = pending.get(token)
  if (!item || !existsSync(item.path)) throw new ServiceFileError('Ce fichier n’est plus en attente. Ouvrez-le de nouveau.')
  const { agenda, songs, media, themes } = item.manifest
  const newThemes = themes.filter((preset) => !isKnownTheme(preset))
  const content = JSON.stringify([newThemes, agenda.items])
  const urls = await adoptMedia(item.path, media.filter(({ url }) => content.includes(JSON.stringify(url))))
  for (const { name, theme } of useLocalMedia(newThemes, urls)) saveCustomTheme(name, theme)
  const opened = importAgendaBundle({ ...agenda, items: useLocalMedia(agenda.items, urls), songs }, mode)
  discardServiceFile(token)
  return opened
}
