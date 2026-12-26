import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  applyAppPreset,
  applyAppTheme,
  persistAppPreset,
  persistAppTheme,
  readStoredAppPreset,
  readStoredAppTheme,
  type AppTheme,
} from '../lib/appTheme'
import type { AppPreset } from '../lib/uiThemes'

interface AppThemeContextValue {
  theme: AppTheme
  setTheme: (theme: AppTheme) => void
  toggleTheme: () => void
  preset: AppPreset
  setPreset: (preset: AppPreset) => void
}

const AppThemeContext = createContext<AppThemeContextValue | null>(null)

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<AppTheme>(() => readStoredAppTheme())
  const [preset, setPresetState] = useState<AppPreset>(() => readStoredAppPreset())

  const setTheme = useCallback((next: AppTheme) => {
    setThemeState(next)
  }, [])

  const toggleTheme = useCallback(() => {
    setThemeState((current) => (current === 'dark' ? 'light' : 'dark'))
  }, [])

  useEffect(() => {
    applyAppTheme(theme)
    persistAppTheme(theme)
  }, [theme])

  useEffect(() => {
    applyAppPreset(preset)
    persistAppPreset(preset)
  }, [preset])

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme, preset, setPreset: setPresetState }),
    [theme, setTheme, toggleTheme, preset],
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
