import type { ThemeConfig } from './types.js'
import { normalizeThemeConfig, resolveThemeForRender } from './theme-normalize.js'

/** Fusionne le thème live du stage avec les modifications en cours dans le designer. */
export function mergeDesignerPreviewTheme(
  baseTheme: Partial<ThemeConfig> | undefined,
  editorTheme: ThemeConfig | null | undefined,
): ThemeConfig {
  const base: Partial<ThemeConfig> = baseTheme ?? {}
  if (!editorTheme) {
    return resolveThemeForRender(base)
  }

  return resolveThemeForRender(
    normalizeThemeConfig({
      ...base,
      ...editorTheme,
      referenceBox: editorTheme.referenceBox ?? base.referenceBox,
      verseBodyBox: editorTheme.verseBodyBox ?? base.verseBodyBox,
      verseContainer: editorTheme.verseContainer ?? base.verseContainer,
      backgroundVariants: editorTheme.backgroundVariants ?? base.backgroundVariants,
      activeBackgroundVariantId:
        editorTheme.activeBackgroundVariantId ?? base.activeBackgroundVariantId,
      contentPanes: editorTheme.contentPanes ?? base.contentPanes,
    }),
  )
}
