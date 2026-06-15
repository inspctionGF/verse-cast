import type { DisplayState, ThemeConfig, VersePayload } from './types.js'

export const DESIGNER_SAMPLE_REFERENCE = 'Jean 3:16'

export const DESIGNER_SAMPLE_TEXT =
  'Car Dieu a tant aimé le monde qu\'il a donné son Fils unique, afin que quiconque croit en lui ne périsse point, mais qu\'il ait la vie éternelle.'

export const DESIGNER_SAMPLE_TRANSLATION = 'LSG'

export const DESIGNER_SAMPLE_VERSES: VersePayload[] = [
  {
    reference: DESIGNER_SAMPLE_REFERENCE,
    text: DESIGNER_SAMPLE_TEXT,
    translationCode: DESIGNER_SAMPLE_TRANSLATION,
    bookId: 43,
    chapter: 3,
    verse: 16,
  },
]

export const DESIGNER_SAMPLE_VERSES_DUAL: VersePayload[] = [
  ...DESIGNER_SAMPLE_VERSES,
  {
    reference: DESIGNER_SAMPLE_REFERENCE,
    text: 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.',
    translationCode: 'KJV',
    bookId: 43,
    chapter: 3,
    verse: 16,
  },
]

export function buildDesignerPreviewState(
  baseState: Pick<DisplayState, 'layout' | 'mode' | 'verses'>,
  theme: ThemeConfig,
): DisplayState {
  const layout = baseState.layout === 'dual' ? 'dual' : 'single'
  const hasLiveContent = baseState.mode === 'verse' && baseState.verses.length > 0
  const verses = hasLiveContent
    ? baseState.verses
    : layout === 'dual'
      ? DESIGNER_SAMPLE_VERSES_DUAL
      : DESIGNER_SAMPLE_VERSES

  return {
    mode: 'verse',
    layout,
    verses,
    theme,
  }
}
