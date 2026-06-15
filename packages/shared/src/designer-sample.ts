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

export const DESIGNER_TRANSITION_ALT_VERSES: VersePayload[] = [
  {
    reference: 'Psaume 23:1',
    text: 'L\'Éternel est mon berger : je ne manque de rien.',
    translationCode: 'LSG',
    bookId: 19,
    chapter: 23,
    verse: 1,
  },
]

export function pickDesignerPreviewVerses(alternateSample: boolean, layout: DisplayState['layout']): VersePayload[] {
  if (layout === 'dual') {
    return alternateSample
      ? [...DESIGNER_TRANSITION_ALT_VERSES, ...DESIGNER_SAMPLE_VERSES_DUAL.slice(1)]
      : DESIGNER_SAMPLE_VERSES_DUAL
  }
  return alternateSample ? DESIGNER_TRANSITION_ALT_VERSES : DESIGNER_SAMPLE_VERSES
}

export function buildDesignerPreviewState(
  baseState: Pick<DisplayState, 'layout' | 'mode' | 'verses'>,
  theme: ThemeConfig,
  options?: { alternateSample?: boolean },
): DisplayState {
  const layout = baseState.layout === 'dual' ? 'dual' : 'single'
  const hasLiveContent = baseState.mode === 'verse' && baseState.verses.length > 0
  const verses = hasLiveContent
    ? baseState.verses
    : pickDesignerPreviewVerses(Boolean(options?.alternateSample), layout)

  return {
    mode: 'verse',
    layout,
    verses,
    theme,
  }
}
