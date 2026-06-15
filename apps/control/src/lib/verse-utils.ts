import type { DisplayState, QueuedVerse, SearchResult, VerseResult } from '@verse-cast/shared'

export interface VerseSelectionOptions {
  translationCode?: string
  dual?: boolean
  secondaryTranslation?: string
}

export function verseTranslationCode(
  verse: SearchResult | VerseResult,
  fallbackTranslation: string,
): string {
  return 'translationCode' in verse ? verse.translationCode : fallbackTranslation
}

export function isVerseOnAir(
  state: DisplayState,
  reference: string,
  translationCode: string,
): boolean {
  if (state.mode !== 'verse' || state.verses.length === 0) return false
  const primary = state.verses[0]
  return (
    primary.reference.toLowerCase() === reference.toLowerCase() &&
    primary.translationCode.toLowerCase() === translationCode.toLowerCase()
  )
}

export function liveReferenceLabel(state: DisplayState): string | null {
  if (state.mode !== 'verse' || state.verses.length === 0) return null
  return state.verses[0].reference
}

export function queueItemToSearchResult(item: QueuedVerse): SearchResult {
  return {
    id: 0,
    bookId: 0,
    chapter: 0,
    verse: 0,
    text: item.reference,
    reference: item.reference,
    translationCode: item.translation,
    bookName: '',
    snippet: item.reference,
  }
}

export function resolveSelectionDisplay(
  verse: SearchResult | VerseResult | null,
  fallbackTranslation: string,
  dualMode: boolean,
  secondaryTranslation: string,
  selectionOptions: VerseSelectionOptions | null,
): { translationCode: string; dual: boolean; secondaryTranslation?: string } {
  const translationCode =
    selectionOptions?.translationCode ??
    (verse ? verseTranslationCode(verse, fallbackTranslation) : fallbackTranslation)
  const dual = selectionOptions?.dual ?? dualMode
  const secondary =
    selectionOptions?.secondaryTranslation ?? (dual ? secondaryTranslation : undefined)
  return { translationCode, dual, secondaryTranslation: secondary }
}
