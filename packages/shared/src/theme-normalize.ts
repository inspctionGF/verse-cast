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
