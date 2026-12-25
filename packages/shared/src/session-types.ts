import type { VersePayload } from './types.js'
import type { StageNetworkEndpoints } from './stage-types.js'
import { songCuesMatch, type SongCue } from './song-types.js'

export const MAX_QUEUE_ITEMS = 40

export interface QueuedVerse {
  id: string
  reference: string
  translation: string
  secondaryTranslation?: string
  dual: boolean
  song?: SongCue
  /** Sorties prévues pour cet élément ; absent : celles choisies au moment de l'envoi. */
  stageIds?: string[]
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
  displayedAt: number
}

export interface SessionState {
  queue: QueuedVerse[]
  history: HistoryEntry[]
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
  source: Pick<HistoryEntry, 'reference' | 'translation' | 'dual' | 'secondaryTranslation' | 'song'>,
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
