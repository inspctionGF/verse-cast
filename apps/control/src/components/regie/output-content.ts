import { MAX_LINES_PER_SLIDE, songLinesDrift, type SongOutput, type StageConfig, type StageContentOverride } from '@verse-cast/shared'

/** Valeur du menu, jamais un code de traduction. */
export const HIDDEN_VERSES = '__masque'

export const SONG_OPTIONS: Array<{ value: NonNullable<StageContentOverride['songs']>; label: string }> = [
  { value: 'program', label: "Comme l'opérateur" },
  { value: 'lyrics', label: 'Paroles' },
  { value: 'both', label: 'Paroles et traduction' },
  { value: 'translation', label: 'Traduction seule' },
  { value: 'hide', label: 'Ne pas afficher' },
]

export const SONG_LINES_OPTIONS = [
  { value: '', label: 'Comme le chant' },
  ...Array.from({ length: MAX_LINES_PER_SLIDE }, (_, index) => ({ value: String(index + 1), label: index === 0 ? '1 ligne' : `${index + 1} lignes` })),
  { value: '0', label: 'Bloc entier' },
]

export const songLinesValue = ({ contentOverride }: StageConfig) => String(contentOverride?.songLines ?? '')

export const songLinesPatch = ({ contentOverride }: StageConfig, value: string): Partial<StageConfig> => ({
  contentOverride: { ...contentOverride, songLines: value === '' ? null : Number(value) },
})

/** Avertit quand deux sorties changent d'écran à contretemps. */
export function songLinesWarning(outputs: SongOutput[], id: string): string | null {
  const drift = songLinesDrift(outputs, id)
  if (!drift) return null
  const others = drift.others.map(({ name, lines }) => `${name} (${lines} ligne${lines! > 1 ? 's' : ''})`).join(' et ')
  return `Se décale avec ${others} : les écrans ne changent pas ensemble. Choisissez ${drift.suggestions.join(' ou ')}.`
}

export const versesValue = ({ contentOverride }: StageConfig) =>
  contentOverride?.verses === 'hide' ? HIDDEN_VERSES : (contentOverride?.translation ?? '')

export const versesPatch = ({ contentOverride }: StageConfig, value: string): Partial<StageConfig> => ({
  contentOverride: {
    ...contentOverride,
    verses: value === HIDDEN_VERSES ? 'hide' : 'show',
    translation: value === HIDDEN_VERSES ? (contentOverride?.translation ?? null) : value || null,
  },
})
