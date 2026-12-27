import { DEFAULT_PRESET, isAppPreset, type AppPreset } from './uiThemes'

export type AppTheme = 'light' | 'dark'
/** `system` : celui de l'ordinateur, suivi quand il change. */
export type AppThemeChoice = AppTheme | 'system'

export const SYSTEM_DARK = '(prefers-color-scheme: dark)'

export const APP_THEME_STORAGE_KEY = 'versecast-ui-theme'
export const APP_PRESET_STORAGE_KEY = 'versecast-ui-preset'

export function readStoredAppTheme(): AppThemeChoice {
  try {
    const stored = localStorage.getItem(APP_THEME_STORAGE_KEY)
    if (stored === 'light' || stored === 'dark' || stored === 'system') return stored
  } catch {
    /* localStorage indisponible */
  }
  return 'dark'
}

export const resolveAppTheme = (choice: AppThemeChoice): AppTheme =>
  choice === 'system' ? (window.matchMedia(SYSTEM_DARK).matches ? 'dark' : 'light') : choice

export function persistAppTheme(theme: AppThemeChoice): void {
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
