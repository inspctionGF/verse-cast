export type PreferencesSection =
  | 'general'
  | 'appearance'
  | 'broadcast'
  | 'ndi'
  | 'obs'
  | 'advanced'
  | 'about'

export interface PreferencesNavItem {
  id: PreferencesSection
  label: string
}

export const PREFERENCES_NAV: PreferencesNavItem[] = [
  { id: 'general', label: 'Général' },
  { id: 'appearance', label: 'Apparence' },
  { id: 'broadcast', label: 'Diffusion' },
  { id: 'ndi', label: 'NDI' },
  { id: 'obs', label: 'OBS' },
  { id: 'advanced', label: 'Avancé' },
  { id: 'about', label: 'À propos' },
]
