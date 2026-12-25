import type { StageConfig, StageContentOverride } from '@verse-cast/shared'

/** Valeur du menu, jamais un code de traduction. */
export const HIDDEN_VERSES = '__masque'

export const SONG_OPTIONS: Array<{ value: NonNullable<StageContentOverride['songs']>; label: string }> = [
  { value: 'program', label: "Comme l'opérateur" },
  { value: 'lyrics', label: 'Paroles' },
  { value: 'both', label: 'Paroles et traduction' },
  { value: 'translation', label: 'Traduction seule' },
  { value: 'hide', label: 'Ne pas afficher' },
]

export const versesValue = ({ contentOverride }: StageConfig) =>
  contentOverride?.verses === 'hide' ? HIDDEN_VERSES : (contentOverride?.translation ?? '')

export const versesPatch = ({ contentOverride }: StageConfig, value: string): Partial<StageConfig> => ({
  contentOverride: {
    ...contentOverride,
    verses: value === HIDDEN_VERSES ? 'hide' : 'show',
    translation: value === HIDDEN_VERSES ? (contentOverride?.translation ?? null) : value || null,
  },
})
