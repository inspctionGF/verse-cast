import { useEffect } from 'react'
import type { CanvasDesign, ThemeConfig } from '@verse-cast/shared'
import { extractInstalledFontName, getThemePrimaryFontFamilyFromConfig } from '@verse-cast/shared'
import { loadGoogleFont } from '../lib/google-fonts'

export function useThemeWebFont(theme: ThemeConfig) {
  useEffect(() => {
    const family = getThemePrimaryFontFamilyFromConfig(theme)
    if (family) loadGoogleFont(family)
  }, [theme.fontPreset, theme.fontFamily])
}

/** Charge les polices nommées par ces piles CSS. */
export function useWebFonts(stacks: string[]) {
  const families = [...new Set(stacks)].join('|')
  useEffect(() => {
    for (const stack of families.split('|')) {
      const family = extractInstalledFontName(stack)
      if (family) loadGoogleFont(family)
    }
  }, [families])
}

/** Charge toutes les polices d'un canevas. */
export function useCanvasWebFonts(design: CanvasDesign | null) {
  useWebFonts(design?.elements.flatMap((element) => (element.text ? [element.text.fontFamily] : [])) ?? [])
}
