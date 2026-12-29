import Database from 'better-sqlite3'
import {
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { z } from 'zod'
import {
  BACKUP_CATEGORIES,
  BACKUP_FORMAT,
  BACKUP_VERSION,
  isAgendaId,
  isVideoUrl,
  type BackupCategory,
  type BackupCategorySummary,
  type BackupCopyMode,
  type BackupFolderInfo,
  type BackupManifest,
  type BackupRequest,
  type BackupResponse,
  type BackupSourceCategory,
  type BackupStatusResponse,
  type RestoreRequest,
  type RestoreResponse,
  type TaskProgress,
} from '@verse-cast/shared'
import { closeExtraBibleDb, getExtraBibleDb } from './bibles/extra.js'
import {
  getAgendasPath,
  getAssetsPath,
  getExtraBibleDatabasePath,
  getProposalsPath,
  getSettingsPath,
  getSongsDatabasePath,
} from './paths.js'
import { readSettingsFile, retryLocked } from './settings/file.js'
import { closeSongsDb, getSongsDb } from './songs/store.js'

const MANIFEST_FILE = 'sauvegarde.json'
const SETTINGS_FILE = 'settings.json'
const DIRS: Record<BackupCategory, string> = {
  songs: 'chants',
  bibles: 'bibles',
  media: 'medias',
  services: 'services',
  settings: 'reglages',
}
const LABELS: Record<BackupCategory, string> = {
  songs: 'chants',
  bibles: 'bibles',
  media: 'médias',
  services: 'services',
  settings: 'réglages',
}
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'])
const isMediaFile = (file: string) => IMAGE_EXT.has(extname(file).toLowerCase()) || isVideoUrl(file)
const isAgendaFile = (file: string) => file.endsWith('.json') && isAgendaId(basename(file, '.json'))

/** Sauvegarde ou restauration refusée, avec la raison à montrer. */
export class BackupError extends Error {
  override name = 'BackupError'
}

export type BackupProgressListener = (progress: TaskProgress) => void

/** Copie un fichier en annonçant chaque morceau lu : la barre avance même sur une grosse vidéo. */
async function copyFileWithProgress(from: string, to: string, onBytes: (bytes: number) => void): Promise<void> {
  const counter = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      onBytes(chunk.length)
      callback(null, chunk)
    },
  })
  await pipeline(createReadStream(from), counter, createWriteStream(to))
}

const manifestSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.number().int().min(1),
  createdAt: z.string().min(1),
  categories: z
    .array(
      z.object({
        id: z.enum(BACKUP_CATEGORIES as unknown as [BackupCategory, ...BackupCategory[]]),
        count: z.number().int().min(0),
        files: z.number().int().min(0),
        bytes: z.number().int().min(0),
      }),
    )
    .max(BACKUP_CATEGORIES.length),
})

function isWithin(parent: string, child: string): boolean {
  const rel = relative(parent, child)
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
}

function resolveFolder(input: string): string {
  const trimmed = input.trim()
  if (!trimmed) throw new BackupError('Choisissez un dossier de sauvegarde.')
  if (!isAbsolute(trimmed)) throw new BackupError('Indiquez un chemin complet, par exemple D:\\Sauvegardes\\VerseCast.')
  return resolve(trimmed)
}

function assertOutsideData(folder: string): void {
  for (const root of [dirname(getSettingsPath()), getAssetsPath(), getAgendasPath()]) {
    if (isWithin(resolve(root), folder)) {
      throw new BackupError('Choisissez un dossier de sauvegarde en dehors des données de VerseCast.')
    }
  }
}

function readManifest(folder: string): { manifest: BackupManifest | null; problem: string | null } {
  const path = join(folder, MANIFEST_FILE)
  if (!existsSync(path)) return { manifest: null, problem: null }
  let raw: unknown
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return { manifest: null, problem: 'Le fichier de sauvegarde est illisible ou abîmé.' }
  }
  const parsed = manifestSchema.safeParse(raw)
  if (!parsed.success) return { manifest: null, problem: 'Ce dossier ne contient pas une sauvegarde VerseCast valide.' }
  if (parsed.data.version > BACKUP_VERSION) {
    return { manifest: null, problem: 'Cette sauvegarde vient d’une version plus récente de VerseCast. Mettez l’application à jour.' }
  }
  const ids = new Set(parsed.data.categories.map((item) => item.id))
  if (ids.size !== parsed.data.categories.length) {
    return { manifest: null, problem: 'Ce dossier ne contient pas une sauvegarde VerseCast valide.' }
  }
  return { manifest: parsed.data as BackupManifest, problem: null }
}

function inspectFolder(path: string): BackupFolderInfo {
  if (!existsSync(path)) return { path, exists: false, manifest: null, problem: null }
  let isDirectory: boolean
  try {
    isDirectory = statSync(path).isDirectory()
  } catch {
    isDirectory = false
  }
  if (!isDirectory) return { path, exists: true, manifest: null, problem: 'Le chemin choisi n’est pas un dossier.' }
  const { manifest, problem } = readManifest(path)
  if (problem) return { path, exists: true, manifest: null, problem }
  if (manifest) return { path, exists: true, manifest, problem: null }
  let entries: string[]
  try {
    entries = readdirSync(path)
  } catch {
    return { path, exists: true, manifest: null, problem: 'Ce dossier ne peut pas être lu.' }
  }
  if (entries.length > 0) {
    return {
      path,
      exists: true,
      manifest: null,
      problem: 'Ce dossier contient déjà des fichiers qui ne viennent pas de VerseCast. Choisissez un dossier vide ou une sauvegarde VerseCast.',
    }
  }
  return { path, exists: true, manifest: null, problem: null }
}

function dirBytes(dir: string): number {
  let total = 0
  for (const file of readdirSync(dir)) {
    const info = statSync(join(dir, file))
    if (info.isFile()) total += info.size
  }
  return total
}

function countBibleTranslations(path: string): number {
  let db: Database.Database | null = null
  try {
    db = new Database(path, { readonly: true, fileMustExist: true })
    return (db.prepare('SELECT COUNT(*) AS n FROM translations').get() as { n: number }).n
  } catch {
    return 0
  } finally {
    db?.close()
  }
}

function countSongs(db = getSongsDb()): number {
  return (db.prepare('SELECT COUNT(*) AS n FROM songs').get() as { n: number }).n
}

function sourceCategories(): BackupSourceCategory[] {
  const songsDb = getSongsDb()
  const songsFiles = [getSongsDatabasePath(), getProposalsPath()].filter(existsSync)
  const songs: BackupSourceCategory = {
    id: 'songs',
    count: countSongs(songsDb),
    files: songsFiles.length,
    bytes: songsFiles.reduce((total, file) => total + statSync(file).size, 0),
    exists: true,
  }

  const extra = getExtraBibleDb()
  const extraPath = getExtraBibleDatabasePath()
  const hasBibles = extra !== null && existsSync(extraPath)
  const bibles: BackupSourceCategory = {
    id: 'bibles',
    count: extra && hasBibles ? (extra.prepare('SELECT COUNT(*) AS n FROM translations').get() as { n: number }).n : 0,
    files: hasBibles ? 1 : 0,
    bytes: hasBibles ? statSync(extraPath).size : 0,
    exists: hasBibles,
  }

  const assets = getAssetsPath()
  const assetEntries = existsSync(assets) ? readdirSync(assets) : []
  const mediaFiles = assetEntries.filter(isMediaFile)
  const mediaBytes = assetEntries.reduce((total, file) => {
    const info = statSync(join(assets, file))
    return info.isFile() && (isMediaFile(file) || file === 'noms.json') ? total + info.size : total
  }, 0)
  const media: BackupSourceCategory = {
    id: 'media',
    count: mediaFiles.length,
    files: mediaFiles.length + (assetEntries.includes('noms.json') ? 1 : 0),
    bytes: mediaBytes,
    exists: mediaFiles.length > 0 || assetEntries.includes('noms.json'),
  }

  const agendas = getAgendasPath()
  const agendaFiles = existsSync(agendas) ? readdirSync(agendas).filter(isAgendaFile) : []
  const services: BackupSourceCategory = {
    id: 'services',
    count: agendaFiles.length,
    files: agendaFiles.length,
    bytes: agendaFiles.reduce((total, file) => total + statSync(join(agendas, file)).size, 0),
    exists: agendaFiles.length > 0,
  }

  const settings = readSettingsFile()
  const settingsPayload = JSON.stringify(settings, null, 2)
  const config: BackupSourceCategory = {
    id: 'settings',
    count: settings.customThemes.length,
    files: 1,
    bytes: Buffer.byteLength(settingsPayload, 'utf8'),
    exists: true,
  }
  return [songs, bibles, media, services, config]
}

export function getBackupStatus(folder?: string): BackupStatusResponse {
  const suggestedFolder = join(homedir(), 'Documents', 'VerseCast-Sauvegardes')
  let info: BackupFolderInfo | null = null
  const trimmed = folder?.trim()
  if (trimmed) {
    try {
      const path = resolveFolder(trimmed)
      assertOutsideData(path)
      info = inspectFolder(path)
    } catch (error) {
      info = {
        path: trimmed,
        exists: false,
        manifest: null,
        problem: error instanceof Error ? error.message : 'Dossier invalide.',
      }
    }
  }
  return { source: sourceCategories(), suggestedFolder, folder: info }
}

type CopySummary = Pick<BackupCategorySummary, 'count' | 'files' | 'bytes'>

function replaceFile(temp: string, target: string): void {
  try {
    retryLocked(() => renameSync(temp, target))
  } catch (error) {
    if (!existsSync(target)) throw error
    rmSync(target, { force: true })
    renameSync(temp, target)
  }
}

async function backupDatabase(db: Database.Database, target: string): Promise<void> {
  const temp = `${target}.tmp`
  rmSync(temp, { force: true })
  await db.backup(temp)
  replaceFile(temp, target)
}

const CATEGORY_LABELS: Record<BackupCategory, string> = {
  songs: 'Chants et recueils',
  bibles: 'Bibles importées',
  media: 'Médias',
  services: 'Services',
  settings: 'Réglages et thèmes',
}

async function copyCategory(id: BackupCategory, dest: string, onBytes: (bytes: number) => void): Promise<CopySummary> {
  switch (id) {
    case 'songs': {
      const db = getSongsDb()
      const target = join(dest, 'songs.sqlite')
      await backupDatabase(db, target)
      onBytes(statSync(target).size)
      const proposals = getProposalsPath()
      if (existsSync(proposals)) await copyFileWithProgress(proposals, join(dest, 'chants-proposes.json'), onBytes)
      return { count: countSongs(db), files: readdirSync(dest).length, bytes: dirBytes(dest) }
    }
    case 'bibles': {
      const db = getExtraBibleDb()
      const file = join(dest, 'bibles-imported.sqlite')
      if (db) {
        await backupDatabase(db, file)
        onBytes(statSync(file).size)
      }
      const exists = existsSync(file)
      return {
        count: exists ? countBibleTranslations(file) : 0,
        files: exists ? 1 : 0,
        bytes: exists ? statSync(file).size : 0,
      }
    }
    case 'media': {
      const source = getAssetsPath()
      const entries = existsSync(source) ? readdirSync(source) : []
      for (const file of entries) {
        if (!isMediaFile(file) && file !== 'noms.json') continue
        const from = join(source, file)
        if (!statSync(from).isFile()) continue
        await copyFileWithProgress(from, join(dest, file), onBytes)
      }
      const copied = readdirSync(dest)
      return { count: copied.filter(isMediaFile).length, files: copied.length, bytes: dirBytes(dest) }
    }
    case 'services': {
      const source = getAgendasPath()
      const files = existsSync(source) ? readdirSync(source).filter(isAgendaFile) : []
      for (const file of files) await copyFileWithProgress(join(source, file), join(dest, file), onBytes)
      const copied = readdirSync(dest).filter(isAgendaFile)
      return {
        count: copied.length,
        files: copied.length,
        bytes: copied.reduce((total, file) => total + statSync(join(dest, file)).size, 0),
      }
    }
    case 'settings': {
      const settings = readSettingsFile()
      const payload = JSON.stringify(settings, null, 2)
      writeFileSync(join(dest, SETTINGS_FILE), payload, 'utf8')
      const bytes = Buffer.byteLength(payload, 'utf8')
      onBytes(bytes)
      return { count: settings.customThemes.length, files: 1, bytes }
    }
  }
}

interface WriteBackupOptions {
  previous?: BackupManifest | null
  actionLabel?: string
  onProgress?: (fraction: number, label: string, loaded?: number, total?: number) => void
}

async function writeBackup(
  folder: string,
  modes: Partial<Record<BackupCategory, BackupCopyMode>>,
  options: WriteBackupOptions = {},
): Promise<BackupManifest> {
  const actionLabel = options.actionLabel ?? 'Sauvegarde'
  const emit = options.onProgress
  const selected = BACKUP_CATEGORIES.filter((id) => modes[id])
  const sources = new Map(sourceCategories().map((item) => [item.id, item]))
  const weights = selected.map((id) => Math.max(1, sources.get(id)?.bytes ?? 0))
  const totalWeight = Math.max(1, weights.reduce((sum, weight) => sum + weight, 0))
  const bytesTotal = selected.reduce((sum, id) => sum + (sources.get(id)?.bytes ?? 0), 0)
  let baseWeight = 0
  let baseBytes = 0
  const report = (label: string, fraction: number, loaded?: number) => {
    if (!emit) return
    const total = bytesTotal > 0 ? bytesTotal : undefined
    emit(
      Math.min(1, Math.max(0, fraction)),
      label,
      total !== undefined && loaded !== undefined ? Math.min(loaded, total) : undefined,
      total,
    )
  }
  mkdirSync(folder, { recursive: true })
  const byId = new Map<BackupCategory, BackupCategorySummary>()
  // Les catégories d'une sauvegarde précédente qu'on ne refait pas restent décrites : leurs fichiers sont toujours là.
  for (const item of options.previous?.categories ?? []) {
    if (!modes[item.id] && existsSync(join(folder, DIRS[item.id]))) byId.set(item.id, item)
  }
  for (let index = 0; index < selected.length; index += 1) {
    const id = selected[index]!
    const mode = modes[id]!
    const weight = weights[index]!
    const sourceBytes = sources.get(id)?.bytes ?? 0
    const label = `${actionLabel} — ${CATEGORY_LABELS[id]}`
    report(label, baseWeight / totalWeight, baseBytes)
    const dest = join(folder, DIRS[id])
    if (mode === 'clean') rmSync(dest, { recursive: true, force: true })
    mkdirSync(dest, { recursive: true })
    let actual = 0
    byId.set(id, {
      id,
      ...(await copyCategory(id, dest, (bytes) => {
        actual += bytes
        report(label, (baseWeight + Math.min(actual / weight, 1) * weight) / totalWeight, baseBytes + Math.min(actual, sourceBytes))
      })),
    })
    baseWeight += weight
    baseBytes += sourceBytes
    report(label, baseWeight / totalWeight, baseBytes)
  }
  report(`${actionLabel} terminée`, 1, bytesTotal)
  const manifest: BackupManifest = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    categories: BACKUP_CATEGORIES.flatMap((id) => byId.get(id) ?? []),
  }
  const manifestPath = join(folder, MANIFEST_FILE)
  const temp = `${manifestPath}.tmp`
  writeFileSync(temp, JSON.stringify(manifest, null, 2), 'utf8')
  replaceFile(temp, manifestPath)
  return manifest
}

function friendlyError(error: unknown, prefix: string): string {
  const code = (error as NodeJS.ErrnoException | null)?.code
  const detail =
    code === 'EACCES' || code === 'EPERM'
      ? 'accès refusé. Choisissez un autre dossier ou fermez le fichier qui l’utilise.'
      : code === 'ENOSPC'
        ? 'le disque de destination est plein.'
        : code === 'EROFS'
          ? 'le dossier est en lecture seule.'
          : code === 'EBUSY'
            ? 'un fichier est utilisé par une autre application. Réessayez.'
            : code === 'ENOENT'
              ? 'un fichier ou dossier est introuvable.'
              : error instanceof Error
                ? error.message
                : 'erreur inconnue.'
  return `${prefix} : ${detail}`
}

export async function runBackup(request: BackupRequest, onProgress?: BackupProgressListener): Promise<BackupResponse> {
  const folder = resolveFolder(request.folder)
  assertOutsideData(folder)
  const modes: Partial<Record<BackupCategory, BackupCopyMode>> = {}
  for (const id of BACKUP_CATEGORIES) {
    const mode = request.categories[id]
    if (mode === 'keep' || mode === 'clean') modes[id] = mode
  }
  if (Object.keys(modes).length === 0) throw new BackupError('Choisissez au moins une catégorie à sauvegarder.')
  const info = inspectFolder(folder)
  if (info.problem) throw new BackupError(info.problem)
  onProgress?.({ task: 'backup', label: 'Préparation de la sauvegarde…', fraction: 0 })
  try {
    const manifest = await writeBackup(folder, modes, {
      previous: info.manifest,
      actionLabel: 'Sauvegarde',
      onProgress: (fraction, label, loaded, total) =>
        onProgress?.({
          task: 'backup',
          label,
          fraction,
          ...(loaded !== undefined ? { loaded } : {}),
          ...(total !== undefined ? { total } : {}),
        }),
    })
    return { ok: true, folder, manifest }
  } catch (error) {
    if (error instanceof BackupError) throw error
    throw new BackupError(friendlyError(error, 'La sauvegarde a échoué'))
  }
}

function verifyBackup(folder: string, manifest: BackupManifest, wanted: BackupCategory[]): void {
  const entry = (id: BackupCategory) => manifest.categories.find((item) => item.id === id)!
  const incomplete = (id: BackupCategory) =>
    new BackupError(`La sauvegarde est incomplète : les ${LABELS[id]} sont absents du dossier. Choisissez une autre sauvegarde.`)
  for (const id of wanted) {
    if (id === 'songs' && !existsSync(join(folder, DIRS.songs, 'songs.sqlite'))) throw incomplete(id)
    if (id === 'bibles') {
      const hasFile = existsSync(join(folder, DIRS.bibles, 'bibles-imported.sqlite'))
      if ((entry('bibles').files > 0 || entry('bibles').count > 0) && !hasFile) throw incomplete(id)
    }
    if (id === 'media') {
      const dir = join(folder, DIRS.media)
      if (!existsSync(dir) || !statSync(dir).isDirectory()) throw incomplete(id)
    }
    if (id === 'services') {
      const dir = join(folder, DIRS.services)
      if (!existsSync(dir) || !statSync(dir).isDirectory()) throw incomplete(id)
    }
    if (id === 'settings') {
      const file = join(folder, DIRS.settings, SETTINGS_FILE)
      if (!existsSync(file)) throw incomplete(id)
      let parsed: unknown
      try {
        parsed = JSON.parse(readFileSync(file, 'utf8'))
      } catch {
        throw new BackupError('Les réglages de cette sauvegarde sont illisibles.')
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new BackupError('Les réglages de cette sauvegarde sont illisibles.')
      }
    }
  }
}

function localStamp(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
}

function makeSafetyFolder(folder: string): string {
  const stamp = localStamp()
  let path = join(folder, `sauvegarde-avant-restauration-${stamp}`)
  for (let index = 2; existsSync(path); index += 1) path = join(folder, `sauvegarde-avant-restauration-${stamp}-${index}`)
  return path
}

function removeDatabaseFiles(path: string): void {
  for (const file of [path, `${path}-wal`, `${path}-shm`, `${path}-journal`]) rmSync(file, { force: true })
}

async function restoreCategory(id: BackupCategory, folder: string, onBytes: (bytes: number) => void): Promise<void> {
  switch (id) {
    case 'songs': {
      closeSongsDb()
      const target = getSongsDatabasePath()
      mkdirSync(dirname(target), { recursive: true })
      removeDatabaseFiles(target)
      await copyFileWithProgress(join(folder, DIRS.songs, 'songs.sqlite'), target, onBytes)
      const proposals = join(folder, DIRS.songs, 'chants-proposes.json')
      const proposalsTarget = getProposalsPath()
      if (existsSync(proposals)) {
        mkdirSync(dirname(proposalsTarget), { recursive: true })
        await copyFileWithProgress(proposals, proposalsTarget, onBytes)
      } else {
        rmSync(proposalsTarget, { force: true })
      }
      return
    }
    case 'bibles': {
      closeExtraBibleDb()
      const target = getExtraBibleDatabasePath()
      mkdirSync(dirname(target), { recursive: true })
      removeDatabaseFiles(target)
      const source = join(folder, DIRS.bibles, 'bibles-imported.sqlite')
      if (existsSync(source)) await copyFileWithProgress(source, target, onBytes)
      return
    }
    case 'media': {
      const target = getAssetsPath()
      mkdirSync(target, { recursive: true })
      for (const entry of readdirSync(target)) rmSync(join(target, entry), { recursive: true, force: true })
      const source = join(folder, DIRS.media)
      for (const entry of readdirSync(source)) {
        const from = join(source, entry)
        if (statSync(from).isFile()) await copyFileWithProgress(from, join(target, entry), onBytes)
      }
      return
    }
    case 'services': {
      const target = getAgendasPath()
      mkdirSync(target, { recursive: true })
      for (const entry of readdirSync(target)) if (entry.endsWith('.json')) rmSync(join(target, entry), { force: true })
      const source = join(folder, DIRS.services)
      for (const file of readdirSync(source).filter(isAgendaFile)) {
        await copyFileWithProgress(join(source, file), join(target, file), onBytes)
      }
      return
    }
    case 'settings': {
      const target = getSettingsPath()
      mkdirSync(dirname(target), { recursive: true })
      const temp = `${target}.restauration`
      const raw = readFileSync(join(folder, DIRS.settings, SETTINGS_FILE), 'utf8')
      writeFileSync(temp, raw, 'utf8')
      replaceFile(temp, target)
      onBytes(Buffer.byteLength(raw, 'utf8'))
    }
  }
}

export async function runRestore(request: RestoreRequest, onProgress?: BackupProgressListener): Promise<RestoreResponse> {
  const folder = resolveFolder(request.folder)
  assertOutsideData(folder)
  const info = inspectFolder(folder)
  if (info.problem) throw new BackupError(info.problem)
  const { manifest } = info
  if (!manifest) throw new BackupError('Aucune sauvegarde VerseCast dans ce dossier.')
  const wanted = BACKUP_CATEGORIES.filter((id) => request.categories.includes(id))
  if (wanted.length === 0) throw new BackupError('Choisissez au moins une catégorie à restaurer.')
  for (const id of wanted) {
    if (!manifest.categories.some((item) => item.id === id)) {
      throw new BackupError(`Cette sauvegarde ne contient pas les ${LABELS[id]}.`)
    }
  }
  verifyBackup(folder, manifest, wanted)
  const selected = wanted.map((id) => manifest.categories.find((item) => item.id === id)!)
  const safetyBytes = sourceCategories().reduce((total, item) => total + item.bytes, 0)
  const restoreBytes = selected.reduce((total, item) => total + item.bytes, 0)
  const safetyWeight = Math.max(1, safetyBytes)
  const restoreWeight = Math.max(1, restoreBytes)
  const totalWeight = safetyWeight + restoreWeight
  const bytesTotal = safetyBytes + restoreBytes
  const report = (label: string, fraction: number, loaded?: number) => {
    if (!onProgress) return
    onProgress({
      task: 'restore',
      label,
      fraction: Math.min(1, Math.max(0, fraction)),
      ...(bytesTotal > 0 && loaded !== undefined ? { loaded: Math.min(loaded, bytesTotal), total: bytesTotal } : {}),
    })
  }
  report('Préparation de la restauration…', 0)
  try {
    const safetyFolder = makeSafetyFolder(folder)
    await writeBackup(
      safetyFolder,
      { songs: 'clean', bibles: 'clean', media: 'clean', services: 'clean', settings: 'clean' },
      {
        actionLabel: 'Copie de sécurité',
        onProgress: (fraction, label, loaded) => report(label, (fraction * safetyWeight) / totalWeight, loaded),
      },
    )
    let baseWeight = safetyWeight
    let restoredBytes = 0
    for (const entry of selected) {
      const weight = Math.max(1, entry.bytes)
      const label = `Restauration — ${CATEGORY_LABELS[entry.id]}`
      report(label, baseWeight / totalWeight, safetyBytes + restoredBytes)
      let actual = 0
      await restoreCategory(entry.id, folder, (bytes) => {
        actual += bytes
        report(
          label,
          (baseWeight + Math.min(actual / weight, 1) * weight) / totalWeight,
          safetyBytes + Math.min(actual, entry.bytes),
        )
      })
      baseWeight += weight
      restoredBytes += entry.bytes
      report(label, baseWeight / totalWeight, safetyBytes + restoredBytes)
    }
    report('Restauration terminée', 1, bytesTotal)
    return { ok: true, restored: wanted, safetyFolder }
  } catch (error) {
    if (error instanceof BackupError) throw error
    throw new BackupError(friendlyError(error, 'La restauration a échoué'))
  }
}
