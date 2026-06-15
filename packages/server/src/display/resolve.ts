import type { VersePayload } from '@verse-cast/shared'
import { parseReference } from '@verse-cast/shared'
import { getVersesByReference, toVersePayload } from '../db.js'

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
      verses: primary.map(toVersePayload),
      layout: 'single',
    }
  }

  const secondary = getVersesByReference(secondaryTranslation, parsed)
  const primaryPayload = primary[0] ? toVersePayload(primary[0]) : null
  const secondaryPayload = secondary[0] ? toVersePayload(secondary[0]) : null

  if (!primaryPayload) return null

  return {
    verses: secondaryPayload ? [primaryPayload, secondaryPayload] : [primaryPayload],
    layout: 'dual',
  }
}
