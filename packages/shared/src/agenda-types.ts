import type { QueuedVerse } from './session-types.js'
import type { Song, SongCue } from './song-types.js'

export const AGENDA_FORMAT = 'versecast-agenda' as const
export const AGENDA_VERSION = 1

export interface AgendaVerseItem {
  reference: string
  translation: string
  dual: boolean
  secondaryTranslation?: string
  song?: SongCue
  /** Sorties prévues ; inconnues sur un autre poste, elles sont ignorées à l'envoi. */
  stageIds?: string[]
  note?: string
}

export interface ServiceAgenda {
  format: typeof AGENDA_FORMAT
  version: typeof AGENDA_VERSION
  id: string
  name: string
  description?: string
  items: AgendaVerseItem[]
  createdAt: string
  updatedAt: string
}

/** Fichier d'agenda exporté : il emporte les chants cités pour être lisible sur un autre poste. */
export interface AgendaExport extends ServiceAgenda {
  songs?: Song[]
}

export interface ServiceAgendaSummary {
  id: string
  name: string
  description?: string
  itemCount: number
  createdAt: string
  updatedAt: string
}

export function normalizeAgendaName(name: string): string {
  return name.trim()
}

export function agendaNameKey(name: string): string {
  return normalizeAgendaName(name).toLowerCase()
}

export function createAgendaId(): string {
  return `agenda-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function queuedVerseToAgendaItem(item: QueuedVerse): AgendaVerseItem {
  return {
    reference: item.reference,
    translation: item.translation,
    dual: item.dual,
    secondaryTranslation: item.secondaryTranslation,
    song: item.song,
    stageIds: item.stageIds,
  }
}

export function queueToAgendaItems(queue: QueuedVerse[]): AgendaVerseItem[] {
  return queue.map(queuedVerseToAgendaItem)
}

export function createServiceAgenda(
  name: string,
  items: AgendaVerseItem[] = [],
  description?: string,
): ServiceAgenda {
  const now = new Date().toISOString()
  return {
    format: AGENDA_FORMAT,
    version: AGENDA_VERSION,
    id: createAgendaId(),
    name: normalizeAgendaName(name),
    description: description?.trim() || undefined,
    items,
    createdAt: now,
    updatedAt: now,
  }
}

export function agendaToSummary(agenda: ServiceAgenda): ServiceAgendaSummary {
  return {
    id: agenda.id,
    name: agenda.name,
    description: agenda.description,
    itemCount: agenda.items.length,
    createdAt: agenda.createdAt,
    updatedAt: agenda.updatedAt,
  }
}

function normalizeSongCue(raw: unknown): SongCue | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const { id, slide } = raw as Partial<SongCue>
  return typeof id === 'string' && id && Number.isInteger(slide) && slide! >= 0 ? { id, slide: slide! } : undefined
}

export function normalizeAgendaVerseItem(raw: unknown): AgendaVerseItem | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Partial<AgendaVerseItem>
  if (!item.reference || typeof item.reference !== 'string') return null
  return {
    reference: item.reference.trim(),
    translation: typeof item.translation === 'string' ? item.translation : 'LSG',
    dual: Boolean(item.dual),
    secondaryTranslation:
      typeof item.secondaryTranslation === 'string' ? item.secondaryTranslation : undefined,
    song: normalizeSongCue(item.song),
    stageIds: Array.isArray(item.stageIds) && item.stageIds.length > 0 ? item.stageIds.filter((id) => typeof id === 'string').slice(0, 20) : undefined,
    note: typeof item.note === 'string' ? item.note.trim() || undefined : undefined,
  }
}

export function normalizeAgendaFile(raw: unknown): ServiceAgenda | null {
  if (!raw || typeof raw !== 'object') return null
  const data = raw as Partial<ServiceAgenda>
  if (!data.name || typeof data.name !== 'string') return null

  const items = Array.isArray(data.items)
    ? data.items.map(normalizeAgendaVerseItem).filter((item): item is AgendaVerseItem => item != null)
    : []

  const now = new Date().toISOString()
  const id =
    typeof data.id === 'string' && data.id.trim().length > 0 ? data.id.trim() : createAgendaId()

  return {
    format: AGENDA_FORMAT,
    version: AGENDA_VERSION,
    id,
    name: normalizeAgendaName(data.name),
    description: typeof data.description === 'string' ? data.description.trim() || undefined : undefined,
    items,
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : now,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : now,
  }
}

export function suggestUniqueAgendaName(baseName: string, agendas: ServiceAgendaSummary[]): string {
  const keys = new Set(agendas.map((agenda) => agendaNameKey(agenda.name)))
  const normalized = normalizeAgendaName(baseName)
  if (!keys.has(agendaNameKey(normalized))) return normalized

  const rootMatch = normalized.match(/^(.+?)\s*\(copie(?:\s+(\d+))?\)$/i)
  const root = rootMatch?.[1]?.trim() ?? normalized

  const firstCopy = `${root} (copie)`
  if (!keys.has(agendaNameKey(firstCopy))) return firstCopy

  let index = 2
  while (keys.has(agendaNameKey(`${root} (copie ${index})`))) index += 1
  return `${root} (copie ${index})`
}
