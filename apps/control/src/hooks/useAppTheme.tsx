import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  applyAppPreset,
  applyAppTheme,
  persistAppPreset,
  persistAppTheme,
  readStoredAppPreset,
  readStoredAppTheme,
  resolveAppTheme,
  SYSTEM_DARK,
  type AppTheme,
  type AppThemeChoice,
} from '../lib/appTheme'
import type { AppPreset } from '../lib/uiThemes'

interface AppThemeContextValue {
  theme: AppTheme
  /** Réglage de l'opérateur, dont `theme` découle. */
  choice: AppThemeChoice
  setTheme: (theme: AppThemeChoice) => void
  toggleTheme: () => void
  preset: AppPreset
  setPreset: (preset: AppPreset) => void
}

const AppThemeContext = createContext<AppThemeContextValue | null>(null)

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const [choice, setTheme] = useState<AppThemeChoice>(() => readStoredAppTheme())
  const [theme, setThemeState] = useState<AppTheme>(() => resolveAppTheme(choice))
  const [preset, setPresetState] = useState<AppPreset>(() => readStoredAppPreset())

  const toggleTheme = useCallback(() => {
    setTheme((current) => (resolveAppTheme(current) === 'dark' ? 'light' : 'dark'))
  }, [])

  useEffect(() => {
    persistAppTheme(choice)
    const follow = () => setThemeState(resolveAppTheme(choice))
    follow()
    if (choice !== 'system') return
    const media = window.matchMedia(SYSTEM_DARK)
    media.addEventListener('change', follow)
    return () => media.removeEventListener('change', follow)
  }, [choice])

  useEffect(() => {
    applyAppTheme(theme)
  }, [theme])

  useEffect(() => {
    applyAppPreset(preset)
    persistAppPreset(preset)
  }, [preset])

  const value = useMemo(
    () => ({ theme, choice, setTheme, toggleTheme, preset, setPreset: setPresetState }),
    [theme, choice, toggleTheme, preset],
  )

  return <AppThemeContext.Provider value={value}>{children}</AppThemeContext.Provider>
}

export function useAppTheme(): AppThemeContextValue {
  const ctx = useContext(AppThemeContext)
  if (!ctx) {
    throw new Error('useAppTheme doit être utilisé dans AppThemeProvider')
  }
  return ctx
}
