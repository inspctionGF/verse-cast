import {
  cutSong,
  songScreen,
  songStep,
  type SongLimits,
  parseReference,
  songCueReference,
  songCuesMatch,
  type DisplayState,
  type ParsedReference,
  type QueuedVerse,
  type SearchResult,
  type Song,
  type SongCue,
  type SongStep,
  type VerseResult,
} from '@verse-cast/shared'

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
  const [verse] = state.verses
  return verse.song?.label ?? verse.reference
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
    song: item.song,
    card: item.card,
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

/** Vrai si `reference` (verset ou plage) contient le verset `verseReference`. */
export function referenceCovers(reference: string | null, verseReference: string): boolean {
  if (!reference) return false
  if (reference.toLowerCase() === verseReference.toLowerCase()) return true
  const range = parseReference(reference)
  const verse = parseReference(verseReference)
  return Boolean(
    range &&
      verse &&
      range.bookOrder === verse.bookOrder &&
      range.chapter === verse.chapter &&
      verse.verseStart >= range.verseStart &&
      verse.verseEnd <= range.verseEnd,
  )
}

/** Élément repérable dans la grille : un verset par sa référence, un chant par sa diapositive. */
export interface SlideTarget {
  reference: string
  song?: SongCue
}

export function targetCovers(target: SlideTarget | null | undefined, slide: SlideTarget): boolean {
  if (!target) return false
  if (target.song || slide.song) return songCuesMatch(target.song, slide.song)
  return referenceCovers(target.reference, slide.reference)
}

export interface SongSlideResult extends VerseResult {
  label: string
  /** Le même pour les diapositives que la sortie suivie montre sans changer d'écran. */
  screenId: string
  /** Écran entier de la sortie suivie, quand une autre sortie avance plus vite qu'elle. */
  screen?: { text: string; step: SongStep }
}

/**
 * Diapositives d'un chant au format des versets, pour la grille et l'aperçu.
 * `lines` : lignes par écran de la sortie suivie, dont chaque carte montre l'image.
 */
export function songToSlides(song: Song, limits: SongLimits, lines?: number | null): SongSlideResult[] {
  return cutSong(song, limits).map(({ passage, ...slide }, index) => {
    const shown = songScreen(passage, lines)
    const step = songStep(passage.from, shown.start, slide.text, shown.text)
    return {
      id: index + 1,
      bookId: 0,
      chapter: 0,
      verse: index + 1,
      text: slide.text,
      reference: songCueReference(song.title, slide, index),
      translationCode: '',
      bookName: '',
      song: { id: song.id, slide: index },
      label: slide.label,
      screenId: shown.screen,
      ...(step ? { screen: { text: shown.text, step } } : {}),
    }
  })
}

/** Regroupe des versets consécutifs d'un même chapitre en une seule sélection. */
export function mergeVerses(verses: VerseResult[]): VerseResult | null {
  const first = verses[0]
  const last = verses[verses.length - 1]
  if (!first || !last) return null
  if (first === last) return first
  return {
    ...first,
    reference: `${first.bookName} ${first.chapter}:${first.verse}-${last.verse}`,
    text: verses.map((verse) => verse.text).join(' '),
  }
}

/** Découpe un passage en écrans de `perScreen` versets ; 0 garde tout sur un seul écran. */
export function paginateVerses(verses: VerseResult[], perScreen: number): VerseResult[] {
  const size = perScreen || Math.max(1, verses.length)
  return Array.from({ length: Math.ceil(verses.length / size) }, (_, page) =>
    mergeVerses(verses.slice(page * size, (page + 1) * size))!,
  )
}

export type QueryIntent =
  | { kind: 'reference'; target: ParsedReference }
  | { kind: 'chapter'; target: ParsedReference }
  | { kind: 'text'; text: string }

/** Interprète la recherche : « jn 3 16 » et « Jean 3:16-18 » sont des références, « Jean 3 » un chapitre. */
export function parseQuery(query: string): QueryIntent | null {
  const text = query.trim()
  if (!text || text.startsWith('>')) return null
  const spaced = text.replace(/^(.*[^\d\s:]\S*\s+\d+)\s+(\d+(?:\s*-\s*\d+)?)$/, '$1:$2')
  const reference = parseReference(spaced)
  if (reference) return { kind: 'reference', target: reference }
  const chapter = /\d$/.test(text) ? parseReference(`${text}:1`) : null
  if (chapter) return { kind: 'chapter', target: chapter }
  return text.length >= 2 ? { kind: 'text', text } : null
}
