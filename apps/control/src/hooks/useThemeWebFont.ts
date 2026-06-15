import { useEffect } from 'react'
import type { ThemeConfig } from '@verse-cast/shared'
import { getThemePrimaryFontFamilyFromConfig } from '@verse-cast/shared'
import { loadGoogleFont } from '../lib/google-fonts'

export function useThemeWebFont(theme: ThemeConfig) {
  useEffect(() => {
    const family = getThemePrimaryFontFamilyFromConfig(theme)
    if (family) loadGoogleFont(family)
  }, [theme.fontPreset, theme.fontFamily])
}
