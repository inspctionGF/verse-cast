import type { QueuedVerse, HistoryEntry, ServiceAgenda, SessionService, SessionState, SlideCard, SongCue } from '@verse-cast/shared'
import { readSession, writeSession } from './store.js'
import {
  isVerseInQueue,
  serviceToQueueItems,
  MAX_QUEUE_ITEMS,
  referencesMatch,
  verseToQueueItem,
  versesToHistory,
} from '@verse-cast/shared'
import type { AgendaVerseItem } from '@verse-cast/shared'
import type { VersePayload } from '@verse-cast/shared'

const MAX_HISTORY = 50

export class SessionManager {
  private queue: QueuedVerse[]
  private history: HistoryEntry[]
  private played: QueuedVerse[]
  private service: SessionService | null

  constructor() {
    const { queue, history, played, service } = readSession()
    this.queue = queue
    this.history = history
    this.played = played
    this.service = service
  }

  private persist(): void {
    writeSession(this.getState())
  }

  getState(): SessionState {
    return structuredClone({ queue: this.queue, history: this.history, played: this.played, service: this.service })
  }

  moveSongs(move: (cue: SongCue) => SongCue): void {
    const moved = <T extends { song?: SongCue }>(items: T[]) => items.map((item) => (item.song ? { ...item, song: move(item.song) } : item))
    this.queue = moved(this.queue)
    this.played = moved(this.played)
    this.history = moved(this.history)
    this.persist()
  }

  getQueue(): QueuedVerse[] {
    return structuredClone(this.queue)
  }

  getHistory(): HistoryEntry[] {
    return structuredClone(this.history)
  }

  addToQueue(
    reference: string,
    translation: string,
    dual: boolean,
    secondaryTranslation?: string,
    song?: SongCue,
    stageIds?: string[],
    repeat = false,
    card?: SlideCard,
  ): QueuedVerse[] | null {
    // Un chant peut être repris plus tard dans le culte ; un verset en double doit être voulu.
    if (!song && !card && !repeat && isVerseInQueue(reference, this.queue)) {
      return null
    }
    this.queue.push({ ...verseToQueueItem(reference, translation, dual, secondaryTranslation, song, stageIds), ...(card ? { card } : {}) })
    this.persist()
    return this.getQueue()
  }

  /** Une seule écriture pour tout le lot : il entre en entier, sans enregistrement partiel. */
  addAllToQueue(items: AgendaVerseItem[]): QueuedVerse[] {
    const next = [...this.queue]
    for (const item of items) {
      if (!item.song && !item.card && isVerseInQueue(item.reference, next)) continue
      next.push({ ...verseToQueueItem(item.reference, item.translation, item.dual, item.secondaryTranslation, item.song, item.stageIds), ...(item.card ? { card: item.card } : {}) })
    }
    this.queue = next
    this.persist()
    return this.getQueue()
  }

  isQueueFull(): boolean {
    return this.queue.length >= MAX_QUEUE_ITEMS
  }

  /** `played` : l'élément vient d'être envoyé, il reste visible parmi ceux déjà passés. */
  removeFromQueue(id: string, played = false): QueuedVerse[] {
    const item = this.queue.find((entry) => entry.id === id)
    if (item && played) this.played = [...this.played, item].slice(-MAX_QUEUE_ITEMS)
    this.queue = this.queue.filter((item) => item.id !== id)
    this.persist()
    return this.getQueue()
  }

  clearQueue(): QueuedVerse[] {
    this.queue = []
    this.played = []
    this.service = null
    this.persist()
    return this.getQueue()
  }

  reorderQueue(ids: string[]): QueuedVerse[] {
    const byId = new Map(this.queue.map((item) => [item.id, item]))
    if (ids.length !== this.queue.length || ids.some((id) => !byId.has(id))) {
      return this.getQueue()
    }
    this.queue = ids.map((id) => byId.get(id)!)
    this.persist()
    return this.getQueue()
  }

  peekQueue(): QueuedVerse | null {
    return this.queue[0] ? structuredClone(this.queue[0]) : null
  }

  replaceQueueFromAgenda({ id, name, items }: Pick<ServiceAgenda, 'id' | 'name' | 'items'>): { queue: QueuedVerse[]; truncated: number } {
    this.queue = []
    this.played = []
    const limit = MAX_QUEUE_ITEMS
    const playable = serviceToQueueItems(items)
    const accepted = playable.slice(0, limit)
    for (const item of accepted) {
      this.queue.push(
        { ...verseToQueueItem(item.reference, item.translation, item.dual, item.secondaryTranslation, item.song, item.stageIds), note: item.note, card: item.card, section: item.section, sourceId: item.id },
      )
    }
    this.service = { id, name, itemIds: accepted.flatMap((item) => item.id ?? []) }
    this.persist()
    return {
      queue: this.getQueue(),
      truncated: Math.max(0, playable.length - limit),
    }
  }

  /** Un chant occupe une seule entrée, qui suit la dernière diapositive envoyée. */
  recordHistory(
    verses: VersePayload[],
    source: Pick<HistoryEntry, 'reference' | 'translation' | 'dual' | 'secondaryTranslation' | 'song' | 'card'>,
  ): void {
    if (verses.length === 0) return
    const { song, reference } = source
    const existing = this.history.find((entry) =>
      song || entry.song ? entry.song?.id === song?.id : referencesMatch(entry.reference, reference),
    )
    const entry = versesToHistory(verses, source)
    this.history = [
      existing ? { ...entry, id: existing.id } : entry,
      ...this.history.filter((item) => item !== existing),
    ].slice(0, MAX_HISTORY)
    this.persist()
  }

  clearHistory(): HistoryEntry[] {
    this.history = []
    this.persist()
    return this.getHistory()
  }
}
