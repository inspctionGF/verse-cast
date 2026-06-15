import { createContext, useContext, useMemo, useRef, type ReactNode } from 'react'
import type { ThemeConfig } from '@verse-cast/shared'

interface DesignerThemeContextValue {
  previewTheme: ThemeConfig | null
  setPreviewTheme: (theme: ThemeConfig | null) => void
}

const DesignerThemeContext = createContext<DesignerThemeContextValue | null>(null)

export function DesignerThemeProvider({
  previewTheme,
  setPreviewTheme,
  children,
}: DesignerThemeContextValue & { children: ReactNode }) {
  const previewThemeRef = useRef(previewTheme)
  previewThemeRef.current = previewTheme

  const value = useMemo(
    () => ({
      get previewTheme() {
        return previewThemeRef.current
      },
      setPreviewTheme,
    }),
    [setPreviewTheme],
  )

  return (
    <DesignerThemeContext.Provider value={value}>
      {children}
    </DesignerThemeContext.Provider>
  )
}

export function useDesignerThemePreview(): DesignerThemeContextValue {
  const context = useContext(DesignerThemeContext)
  if (!context) {
    throw new Error('useDesignerThemePreview doit être utilisé dans DesignerThemeProvider.')
  }
  return context
}

export function useDesignerThemePreviewOptional(): DesignerThemeContextValue | null {
  return useContext(DesignerThemeContext)
}
