import type { QueuedVerse } from './session-types.js'
import type { Song, SongCue } from './song-types.js'
import { cardLabel, normalizeSlideCard, type SlideCard } from './slide-card.js'

export const AGENDA_FORMAT = 'versecast-agenda' as const
export const AGENDA_VERSION = 1

export const MAX_ITEM_MINUTES = 600

export interface AgendaVerseItem {
  /** Stable d'un enregistrement à l'autre. */
  id?: string
  /** Absent : l'élément se projette. `section` : titre de partie. `step` : un temps sans projection. */
  kind?: 'section' | 'step'
  /** Annonce, image ou vidéo. */
  card?: SlideCard
  /** Durée prévue. */
  minutes?: number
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
  /** Heure de début, « 10:00 ». */
  startsAt?: string
  /** Modèle : on en part, on ne le joue pas. */
  template?: boolean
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
  startsAt?: string
  template?: boolean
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

/** L'identifiant sert de nom de fichier : rien d'autre que des lettres, des chiffres et des tirets. */
export const isAgendaId = (id: unknown): id is string => typeof id === 'string' && /^[\w-]{1,100}$/.test(id)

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
    ...(item.card ? { card: item.card } : {}),
    stageIds: item.stageIds,
    note: item.note,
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
    ...(agenda.startsAt ? { startsAt: agenda.startsAt } : {}),
    ...(agenda.template ? { template: true } : {}),
    itemCount: agenda.items.filter((item) => item.kind !== 'section').length,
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
  const kind = item.kind === 'section' || item.kind === 'step' ? item.kind : undefined
  const card = kind ? undefined : normalizeSlideCard(item.card)
  const reference = card ? cardLabel(card) : typeof item.reference === 'string' ? item.reference.trim() : ''
  if (!reference) return null
  return {
    ...(isAgendaId(item.id) ? { id: item.id } : {}),
    ...(kind ? { kind } : {}),
    ...(card ? { card } : {}),
    ...(kind !== 'section' && typeof item.minutes === 'number' && item.minutes > 0 ? { minutes: Math.min(MAX_ITEM_MINUTES, Math.round(item.minutes)) } : {}),
    reference,
    translation: typeof item.translation === 'string' ? item.translation : 'LSG',
    dual: Boolean(item.dual),
    secondaryTranslation:
      typeof item.secondaryTranslation === 'string' ? item.secondaryTranslation : undefined,
    song: kind || card ? undefined : normalizeSongCue(item.song),
    stageIds: Array.isArray(item.stageIds) && item.stageIds.length > 0 ? item.stageIds.filter((id) => typeof id === 'string').slice(0, 20) : undefined,
    note: typeof item.note === 'string' ? item.note.trim() || undefined : undefined,
  }
}

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/

export function normalizeAgendaFile(raw: unknown): ServiceAgenda | null {
  if (!raw || typeof raw !== 'object') return null
  const data = raw as Partial<ServiceAgenda>
  if (!data.name || typeof data.name !== 'string') return null

  const items = Array.isArray(data.items)
    ? data.items.map(normalizeAgendaVerseItem).filter((item): item is AgendaVerseItem => item != null)
    : []

  const now = new Date().toISOString()
  const id = isAgendaId(data.id) ? data.id : createAgendaId()

  return {
    format: AGENDA_FORMAT,
    version: AGENDA_VERSION,
    id,
    name: normalizeAgendaName(data.name),
    description: typeof data.description === 'string' ? data.description.trim() || undefined : undefined,
    ...(typeof data.startsAt === 'string' && CLOCK.test(data.startsAt) ? { startsAt: data.startsAt } : {}),
    ...(data.template === true ? { template: true } : {}),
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
