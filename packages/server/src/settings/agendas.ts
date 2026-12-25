import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import type { AgendaVerseItem, ServiceAgenda, ServiceAgendaSummary, ServiceOpenMode, SongCue } from '@verse-cast/shared'
import {
  agendaNameKey,
  agendaToSummary,
  createAgendaId,
  createServiceAgenda,
  createServiceItemId,
  isAgendaId,
  normalizeAgendaFile,
  normalizeAgendaName,
  normalizeAgendaVerseItem,
  suggestUniqueAgendaName,
} from '@verse-cast/shared'
import { getAgendasPath } from '../paths.js'

function ensureAgendasDir(): string {
  const dir = getAgendasPath()
  mkdirSync(dir, { recursive: true })
  return dir
}

function agendaFilePath(id: string): string {
  return join(getAgendasPath(), `${id}.json`)
}

/** Les réglages facultatifs qu'un formulaire peut changer ou vider. */
type AgendaOptions = Pick<Partial<ServiceAgenda>, 'startsAt' | 'template'>

/** Chaque élément garde un identifiant, même venu d'un ancien fichier. */
const withItemIds = (items: AgendaVerseItem[]): AgendaVerseItem[] => {
  const seen = new Set<string>()
  return items.flatMap((raw) => normalizeAgendaVerseItem(raw) ?? []).map((item) => {
    const id = item.id && !seen.has(item.id) ? item.id : createServiceItemId()
    seen.add(id)
    return item.id === id ? item : { ...item, id }
  })
}

function writeAgendaFile(agenda: ServiceAgenda): void {
  ensureAgendasDir()
  const path = agendaFilePath(agenda.id)
  const tempPath = `${path}.tmp`
  writeFileSync(tempPath, JSON.stringify(agenda, null, 2), 'utf8')
  try {
    renameSync(tempPath, path)
  } catch {
    if (existsSync(path)) unlinkSync(path)
    renameSync(tempPath, path)
  }
}

function readAgendaFile(id: string): ServiceAgenda | null {
  if (!isAgendaId(id)) return null
  const path = agendaFilePath(id)
  if (!existsSync(path)) return null
  try {
    const raw = JSON.parse(readFileSync(path, 'utf8')) as unknown
    const agenda = normalizeAgendaFile(raw)
    if (!agenda) return null
    return { ...agenda, id, items: withItemIds(agenda.items) }
  } catch {
    return null
  }
}

export function listAgendas(): ServiceAgendaSummary[] {
  ensureAgendasDir()
  const files = readdirSync(getAgendasPath()).filter((file) => file.endsWith('.json'))
  const summaries: ServiceAgendaSummary[] = []

  for (const file of files) {
    const id = file.replace(/\.json$/, '')
    const agenda = readAgendaFile(id)
    if (agenda) summaries.push(agendaToSummary(agenda))
  }

  return summaries.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  )
}

/** Les diapositives déjà choisies dans les services suivent le nouveau découpage des chants. */
export function moveAgendaSongs(move: (cue: SongCue) => SongCue): void {
  for (const { id } of listAgendas()) {
    const agenda = readAgendaFile(id)
    if (!agenda?.items.some((item) => item.song && item.song.slide > 0)) continue
    writeAgendaFile({ ...agenda, items: agenda.items.map((item) => (item.song ? { ...item, song: move(item.song) } : item)) })
  }
}

export function getAgenda(id: string): ServiceAgenda | null {
  return readAgendaFile(id)
}

export function findAgendaByName(name: string): ServiceAgenda | null {
  const key = agendaNameKey(name)
  ensureAgendasDir()
  for (const file of readdirSync(getAgendasPath()).filter((item) => item.endsWith('.json'))) {
    const agenda = readAgendaFile(file.replace(/\.json$/, ''))
    if (agenda && agendaNameKey(agenda.name) === key) return agenda
  }
  return null
}

export function saveAgenda(
  name: string,
  items: AgendaVerseItem[],
  description?: string,
  { startsAt, template }: AgendaOptions = {},
): ServiceAgenda {
  const normalizedName = normalizeAgendaName(name)
  if (!normalizedName) {
    const error = new Error('Indiquez un nom pour l\'agenda.')
    error.name = 'AgendaNameRequiredError'
    throw error
  }

  const existing = findAgendaByName(normalizedName)
  if (existing) {
    const error = new Error('Un agenda porte déjà ce nom.')
    error.name = 'AgendaNameExistsError'
    throw error
  }

  const agenda: ServiceAgenda = {
    ...createServiceAgenda(normalizedName, withItemIds(items), description),
    ...(startsAt ? { startsAt } : {}),
    ...(template ? { template } : {}),
  }
  writeAgendaFile(agenda)
  return agenda
}

export function updateAgenda(
  id: string,
  patch: { name?: string; description?: string; items?: AgendaVerseItem[] } & AgendaOptions,
): ServiceAgenda | null {
  const current = readAgendaFile(id)
  if (!current) return null

  const nextName = patch.name != null ? normalizeAgendaName(patch.name) : current.name
  if (!nextName) {
    const error = new Error('Indiquez un nom pour l\'agenda.')
    error.name = 'AgendaNameRequiredError'
    throw error
  }

  const conflict = findAgendaByName(nextName)
  if (conflict && conflict.id !== id) {
    const error = new Error('Un agenda porte déjà ce nom.')
    error.name = 'AgendaNameExistsError'
    throw error
  }

  const agenda: ServiceAgenda = {
    ...current,
    name: nextName,
    description:
      patch.description !== undefined ? patch.description.trim() || undefined : current.description,
    startsAt: patch.startsAt !== undefined ? patch.startsAt || undefined : current.startsAt,
    template: patch.template !== undefined ? patch.template || undefined : current.template,
    items: patch.items ? withItemIds(patch.items) : current.items,
    updatedAt: new Date().toISOString(),
  }

  writeAgendaFile(agenda)
  return agenda
}

export function deleteAgenda(id: string): boolean {
  if (!isAgendaId(id)) return false
  const path = agendaFilePath(id)
  if (!existsSync(path)) return false
  unlinkSync(path)
  return true
}

/** Agenda local qui correspond à un fichier : le même, ou un autre du même nom. */
export function findAgendaTwin({ id, name }: Pick<ServiceAgenda, 'id' | 'name'>): ServiceAgenda | null {
  return readAgendaFile(id) ?? findAgendaByName(name)
}

/** Une copie reçoit un nom libre : seul « replace » peut écraser un agenda existant. */
export function importAgenda(raw: unknown, mode: ServiceOpenMode = 'copy'): ServiceAgenda {
  const agenda = normalizeAgendaFile(raw)
  if (!agenda) {
    const error = new Error('Fichier d\'agenda invalide.')
    error.name = 'AgendaInvalidError'
    throw error
  }

  const twin = findAgendaTwin(agenda)
  const others = listAgendas().filter((item) => mode === 'copy' || item.id !== twin?.id)
  const imported: ServiceAgenda = {
    ...agenda,
    id: !twin ? agenda.id : mode === 'replace' ? twin.id : createAgendaId(),
    name: suggestUniqueAgendaName(agenda.name, others),
    items: withItemIds(agenda.items),
    updatedAt: new Date().toISOString(),
  }
  writeAgendaFile(imported)
  return imported
}
