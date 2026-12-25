import type { QueuedVerse, HistoryEntry, SongCue } from '@verse-cast/shared'
import { readSession, writeSession } from './store.js'
import {
  isVerseInQueue,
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

  constructor() {
    const { queue, history } = readSession()
    this.queue = queue
    this.history = history
  }

  private persist(): void {
    writeSession({ queue: this.queue, history: this.history })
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
  ): QueuedVerse[] | null {
    if (isVerseInQueue(reference, this.queue, song)) {
      return null
    }
    this.queue.push(verseToQueueItem(reference, translation, dual, secondaryTranslation, song, stageIds))
    this.persist()
    return this.getQueue()
  }

  /** Une seule écriture pour tout le lot : il entre en entier, sans enregistrement partiel. */
  addAllToQueue(items: AgendaVerseItem[]): QueuedVerse[] {
    const next = [...this.queue]
    for (const item of items) {
      if (isVerseInQueue(item.reference, next, item.song)) continue
      next.push(verseToQueueItem(item.reference, item.translation, item.dual, item.secondaryTranslation, item.song, item.stageIds))
    }
    this.queue = next
    this.persist()
    return this.getQueue()
  }

  isQueueFull(): boolean {
    return this.queue.length >= MAX_QUEUE_ITEMS
  }

  removeFromQueue(id: string): QueuedVerse[] {
    this.queue = this.queue.filter((item) => item.id !== id)
    this.persist()
    return this.getQueue()
  }

  clearQueue(): QueuedVerse[] {
    this.queue = []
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

  replaceQueueFromAgenda(items: AgendaVerseItem[]): { queue: QueuedVerse[]; truncated: number } {
    this.queue = []
    const limit = MAX_QUEUE_ITEMS
    const accepted = items.slice(0, limit)
    for (const item of accepted) {
      this.queue.push(
        verseToQueueItem(item.reference, item.translation, item.dual, item.secondaryTranslation, item.song, item.stageIds),
      )
    }
    this.persist()
    return {
      queue: this.getQueue(),
      truncated: Math.max(0, items.length - limit),
    }
  }

  /** Un chant occupe une seule entrée, qui suit la dernière diapositive envoyée. */
  recordHistory(
    verses: VersePayload[],
    source: Pick<HistoryEntry, 'reference' | 'translation' | 'dual' | 'secondaryTranslation' | 'song'>,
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
