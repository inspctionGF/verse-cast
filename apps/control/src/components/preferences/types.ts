export type PreferencesSection = 'general' | 'broadcast' | 'ndi' | 'about'

export interface PreferencesNavItem {
  id: PreferencesSection
  label: string
}

export const PREFERENCES_NAV: PreferencesNavItem[] = [
  { id: 'general', label: 'Général' },
  { id: 'broadcast', label: 'Appareils' },
  { id: 'ndi', label: 'NDI' },
  { id: 'about', label: 'À propos' },
]

/** Anciens onglets, encore visés par des liens et par le menu du bureau. */
const MOVED: Record<string, PreferencesSection> = { appearance: 'general', obs: 'broadcast', advanced: 'about' }

export function parseSection(value: string | null): PreferencesSection {
  return PREFERENCES_NAV.find((item) => item.id === value)?.id ?? MOVED[value ?? ''] ?? 'general'
}
