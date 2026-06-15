export type AppTheme = 'light' | 'dark'

export const APP_THEME_STORAGE_KEY = 'versecast-ui-theme'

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
