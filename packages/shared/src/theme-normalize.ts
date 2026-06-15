import { DEFAULT_THEME } from './themes.js'
import { resolveFontFamily } from './theme-fonts.js'
import { ensureBackgroundVariants, getActiveBackgroundVariant, applyBackgroundVariant } from './theme-background-variants.js'
import { normalizeOverlayContentPanes } from './content-panes.js'
import type { ThemeConfig } from './types.js'

/** Thème complet prêt pour l'API, la projection et le rendu overlay. */
export function normalizeThemeConfig(theme: Partial<ThemeConfig> | ThemeConfig): ThemeConfig {
  const merged = { ...DEFAULT_THEME, ...theme }
  const normalized: ThemeConfig = {
    ...merged,
    fontFamily: resolveFontFamily(merged.fontPreset, merged.fontFamily),
  }

  const variants = ensureBackgroundVariants(normalized)
  const activeVariant = getActiveBackgroundVariant({ ...normalized, backgroundVariants: variants })

  const withVariants: ThemeConfig = {
    ...normalized,
    backgroundVariants: variants,
    activeBackgroundVariantId: activeVariant.id,
  }

  return normalizeOverlayContentPanes(withVariants)
}

/** Thème résolu pour le rendu overlay (fond via variante active). */
export function resolveThemeForRender(theme: Partial<ThemeConfig> | ThemeConfig): ThemeConfig {
  const normalized = normalizeThemeConfig(theme)
  const activeVariant = getActiveBackgroundVariant(normalized)
  return applyBackgroundVariant(normalized, activeVariant)
}

export function themeRenderSignature(theme: ThemeConfig): string {
  const normalized = normalizeThemeConfig(theme)
  const activeVariant = getActiveBackgroundVariant(normalized)
  const panesSig = (normalized.contentPanes ?? [])
    .map((pane) =>
      [
        pane.id,
        pane.type,
        pane.visible,
        pane.layout.top,
        pane.layout.left,
        pane.layout.width,
        pane.layout.height,
        pane.layout.zIndex,
        pane.staticText,
        pane.customHtml,
        pane.customCss,
        JSON.stringify(pane.box ?? {}),
      ].join(':'),
    )
    .join('|')

  return [
    theme.fontPreset,
    theme.fontFamily,
    theme.fontSize,
    theme.fontWeight,
    theme.lineHeight,
    theme.letterSpacing,
    theme.referenceScale,
    theme.textAlign,
    theme.versePlacement,
    theme.contentMaxWidth,
    theme.safePaddingX,
    theme.safePaddingY,
    theme.textColor,
    theme.referenceColor,
    theme.textShadow,
    theme.outputTransparent,
    theme.transitionMs,
    theme.transitionType,
    normalized.activeBackgroundVariantId,
    activeVariant.backgroundColor,
    activeVariant.backgroundGradient,
    activeVariant.backgroundImage,
    activeVariant.backgroundImageFit,
    activeVariant.backgroundImageOpacity,
    activeVariant.lowerThirdBar,
    activeVariant.lowerThirdBarOpacity,
    activeVariant.lowerThirdBarColor,
    activeVariant.customCss,
    theme.watermarkUrl,
    theme.watermarkOpacity,
    theme.watermarkPosition,
    theme.customCss,
    JSON.stringify(theme.referenceBox ?? {}),
    JSON.stringify(theme.verseBodyBox ?? {}),
    JSON.stringify(theme.verseContainer ?? {}),
    panesSig,
  ].join('|')
}
