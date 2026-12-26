import { DEFAULT_PRESET, isAppPreset, type AppPreset } from './uiThemes'

export type AppTheme = 'light' | 'dark'

export const APP_THEME_STORAGE_KEY = 'versecast-ui-theme'
export const APP_PRESET_STORAGE_KEY = 'versecast-ui-preset'

export function readStoredAppTheme(): AppTheme {
  try {
    const stored = localStorage.getItem(APP_THEME_STORAGE_KEY)
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    /* localStorage indisponible */
  }
  return 'dark'
}

export function persistAppTheme(theme: AppTheme): void {
  try {
    localStorage.setItem(APP_THEME_STORAGE_KEY, theme)
  } catch {
    /* localStorage indisponible */
  }
}

export function applyAppTheme(theme: AppTheme): void {
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
  void window.verseCastDesktop?.setAppTheme?.(theme)
}

export function readStoredAppPreset(): AppPreset {
  try {
    const stored = localStorage.getItem(APP_PRESET_STORAGE_KEY)
    if (isAppPreset(stored)) return stored
  } catch {
    /* localStorage indisponible */
  }
  return DEFAULT_PRESET
}

export function persistAppPreset(preset: AppPreset): void {
  try {
    localStorage.setItem(APP_PRESET_STORAGE_KEY, preset)
  } catch {
    /* localStorage indisponible */
  }
}

export function applyAppPreset(preset: AppPreset): void {
  document.documentElement.dataset.uiTheme = preset
}
