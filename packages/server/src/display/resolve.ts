import type { VersePayload } from '@verse-cast/shared'
import { formatReference, getBookByOrder, parseReference } from '@verse-cast/shared'
import { getVersesByReference, toVersePayload } from '../db.js'

function labelRange(verses: VersePayload[], bookOrder: number): VersePayload[] {
  const first = verses[0]
  const last = verses[verses.length - 1]
  const book = getBookByOrder(bookOrder)
  if (!first || !last || !book || verses.length < 2) return verses
  const reference = formatReference(book, first.chapter, first.verse, last.verse)
  return [{ ...first, reference }, ...verses.slice(1)]
}

function mergeRange(verses: VersePayload[]): VersePayload | null {
  const first = verses[0]
  return first ? { ...first, text: verses.map((verse) => verse.text).join(' ') } : null
}

export function resolveDisplayVerses(
  reference: string,
  translation: string,
  dual: boolean,
  secondaryTranslation?: string,
): { verses: VersePayload[]; layout: 'single' | 'dual' } | null {
  const parsed = parseReference(reference)
  if (!parsed) return null

  const primary = getVersesByReference(translation, parsed)
  if (primary.length === 0) return null

  if (!dual || !secondaryTranslation) {
    return {
      verses: labelRange(primary.map(toVersePayload), parsed.bookOrder),
      layout: 'single',
    }
  }

  const secondary = getVersesByReference(secondaryTranslation, parsed)
  const primaryPayload = mergeRange(labelRange(primary.map(toVersePayload), parsed.bookOrder))
  const secondaryPayload = mergeRange(labelRange(secondary.map(toVersePayload), parsed.bookOrder))

  if (!primaryPayload) return null

  return {
    verses: secondaryPayload ? [primaryPayload, secondaryPayload] : [primaryPayload],
    layout: 'dual',
  }
}
