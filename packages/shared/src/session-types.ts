import type { VersePayload } from './types.js'
import type { StageNetworkEndpoints } from './stage-types.js'
import { songCuesMatch, type SongCue } from './song-types.js'
import type { SlideCard } from './slide-card.js'

export const MAX_QUEUE_ITEMS = 200

export interface QueuedVerse {
  id: string
  reference: string
  translation: string
  secondaryTranslation?: string
  dual: boolean
  song?: SongCue
  card?: SlideCard
  /** Élément du service d'où il vient. */
  sourceId?: string
  /** Partie du service d'où vient l'élément. */
  section?: string
  /** Sorties prévues pour cet élément ; absent : celles choisies au moment de l'envoi. */
  stageIds?: string[]
  /** Consigne pour l'opérateur, jamais projetée. */
  note?: string
  addedAt: number
}

export interface HistoryEntry {
  id: string
  reference: string
  translation: string
  text: string
  dual?: boolean
  secondaryTranslation?: string
  song?: SongCue
  card?: SlideCard
  displayedAt: number
}

/** Service joué au Direct. Le déroulé en est une copie : le changer ne touche pas au service. */
export interface SessionService {
  id: string
  name: string
  /** Éléments du service présents au chargement : un élément absent ensuite a donc été retiré. */
  itemIds: string[]
}

export interface SessionState {
  queue: QueuedVerse[]
  history: HistoryEntry[]
  /** Éléments du déroulé déjà envoyés, dans l'ordre. */
  played: QueuedVerse[]
  service: SessionService | null
}

export interface NetworkAddressInfo {
  interface: string
  address: string
  controlUrl: string
  outputUrl: string
  outputTransparentUrl: string
  monitorUrl: string
  companionUrl: string
  apiUrl: string
  stages: StageNetworkEndpoints[]
}

export interface NetworkInfo {
  hostname: string
  /** Port API principal. */
  port: number
  /** true = tout sur le port API (prod packagée). false = ports séparés en dev. */
  unified: boolean
  /** IP LAN utilisée pour les liens par défaut. */
  lanHost: string
  controlUrl: string
  outputUrl: string
  outputTransparentUrl: string
  monitorUrl: string
  companionUrl: string
  apiUrl: string
  stages: StageNetworkEndpoints[]
  addresses: NetworkAddressInfo[]
}

export function verseToQueueItem(
  reference: string,
  translation: string,
  dual: boolean,
  secondaryTranslation?: string,
  song?: SongCue,
  stageIds?: string[],
): QueuedVerse {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    reference,
    translation,
    secondaryTranslation,
    dual,
    song,
    stageIds: stageIds?.length ? stageIds : undefined,
    addedAt: Date.now(),
  }
}

export function versesToHistory(
  verses: VersePayload[],
  source: Pick<HistoryEntry, 'reference' | 'translation' | 'dual' | 'secondaryTranslation' | 'song' | 'card'>,
): HistoryEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    ...source,
    text: verses[0]?.text ?? '',
    displayedAt: Date.now(),
  }
}

export function referencesMatch(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

export function isVerseInQueue(reference: string, queue: QueuedVerse[], song?: SongCue): boolean {
  return queue.some((item) =>
    song || item.song ? songCuesMatch(item.song, song) : referencesMatch(item.reference, reference),
  )
}

export function isVerseInHistory(reference: string, history: HistoryEntry[]): boolean {
  return history.some((entry) => referencesMatch(entry.reference, reference))
}

/** @deprecated Préférez isVerseInQueue ou isVerseInHistory selon le contexte. */
export function isVerseInQueueOrHistory(
  reference: string,
  queue: QueuedVerse[],
  history: HistoryEntry[],
): boolean {
  return isVerseInQueue(reference, queue) || isVerseInHistory(reference, history)
}
