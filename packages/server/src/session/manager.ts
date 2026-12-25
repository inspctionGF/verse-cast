import type { QueuedVerse, HistoryEntry, SongCue } from '@verse-cast/shared'
import {
  isVerseInQueue,
  referencesMatch,
  verseToQueueItem,
  versesToHistory,
} from '@verse-cast/shared'
import type { AgendaVerseItem } from '@verse-cast/shared'
import type { VersePayload } from '@verse-cast/shared'

const MAX_QUEUE = 20
const MAX_HISTORY = 50

export class SessionManager {
  private queue: QueuedVerse[] = []
  private history: HistoryEntry[] = []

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
  ): QueuedVerse[] | null {
    if (isVerseInQueue(reference, this.queue, song)) {
      return null
    }
    this.queue.push(verseToQueueItem(reference, translation, dual, secondaryTranslation, song))
    return this.getQueue()
  }

  isQueueFull(): boolean {
    return this.queue.length >= MAX_QUEUE
  }

  removeFromQueue(id: string): QueuedVerse[] {
    this.queue = this.queue.filter((item) => item.id !== id)
    return this.getQueue()
  }

  clearQueue(): QueuedVerse[] {
    this.queue = []
    return this.getQueue()
  }

  reorderQueue(ids: string[]): QueuedVerse[] {
    const byId = new Map(this.queue.map((item) => [item.id, item]))
    if (ids.length !== this.queue.length || ids.some((id) => !byId.has(id))) {
      return this.getQueue()
    }
    this.queue = ids.map((id) => byId.get(id)!)
    return this.getQueue()
  }

  peekQueue(): QueuedVerse | null {
    return this.queue[0] ? structuredClone(this.queue[0]) : null
  }

  replaceQueueFromAgenda(items: AgendaVerseItem[]): { queue: QueuedVerse[]; truncated: number } {
    this.queue = []
    const limit = MAX_QUEUE
    const accepted = items.slice(0, limit)
    for (const item of accepted) {
      this.queue.push(
        verseToQueueItem(item.reference, item.translation, item.dual, item.secondaryTranslation, item.song),
      )
    }
    return {
      queue: this.getQueue(),
      truncated: Math.max(0, items.length - limit),
    }
  }

  /** Un chant occupe une seule entrée, qui suit la dernière diapositive envoyée. */
  recordHistory(
    verses: VersePayload[],
    reference: string,
    translation: string,
    song?: SongCue,
  ): HistoryEntry[] {
    if (verses.length === 0) return this.getHistory()

    const existingIndex = this.history.findIndex((entry) =>
      song || entry.song ? entry.song?.id === song?.id : referencesMatch(entry.reference, reference),
    )

    if (existingIndex !== -1) {
      const existing = this.history[existingIndex]!
      const updated: HistoryEntry = {
        ...existing,
        translation,
        text: verses[0]?.text ?? existing.text,
        song,
        displayedAt: Date.now(),
      }
      this.history.splice(existingIndex, 1)
      this.history.unshift(updated)
      return this.getHistory()
    }

    this.history.unshift(versesToHistory(verses, reference, translation, song))
    if (this.history.length > MAX_HISTORY) {
      this.history = this.history.slice(0, MAX_HISTORY)
    }
    return this.getHistory()
  }
}
