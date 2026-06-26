import { formatReference, getBookByOrder, parseReference } from '@verse-cast/shared'

/** Candidats de référence pour la navigation verset par verset (ordre de tentative). */
export function getVerseStepCandidates(reference: string, direction: 'prev' | 'next'): string[] {
  const parsed = parseReference(reference)
  if (!parsed || parsed.verseStart !== parsed.verseEnd) return []

  const book = getBookByOrder(parsed.bookOrder)
  if (!book) return []

  if (direction === 'next') {
    const candidates = [formatReference(book, parsed.chapter, parsed.verseStart + 1)]
    if (parsed.chapter < book.chapterCount) {
      candidates.push(formatReference(book, parsed.chapter + 1, 1))
    }
    return candidates
  }

  if (parsed.verseStart > 1) {
    return [formatReference(book, parsed.chapter, parsed.verseStart - 1)]
  }

  if (parsed.chapter > 1) {
    return [50, 30, 20, 15, 10, 5, 1].map((verse) =>
      formatReference(book, parsed.chapter - 1, verse),
    )
  }

  return []
}

export function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp
  const minutes = Math.floor(diff / 60_000)
  if (minutes < 1) return "À l'instant"
  if (minutes < 60) return `Il y a ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `Il y a ${hours} h`
  const days = Math.floor(hours / 24)
  return `Il y a ${days} j`
}

export function companionHaptic(pattern: number | number[] = 12): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate(pattern)
  }
}
