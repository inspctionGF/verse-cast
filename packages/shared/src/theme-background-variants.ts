import type { BackgroundVariant, ThemeConfig } from './types.js'

export const DEFAULT_BACKGROUND_VARIANT_ID = 'default-bg'

export function createBackgroundVariantFromTheme(
  theme: ThemeConfig,
  id = DEFAULT_BACKGROUND_VARIANT_ID,
  name = 'Par défaut',
): BackgroundVariant {
  return {
    id,
    name,
    backgroundColor: theme.backgroundColor,
    backgroundGradient: theme.backgroundGradient ?? null,
    backgroundImage: theme.backgroundImage ?? null,
    backgroundImageFit: theme.backgroundImageFit ?? 'cover',
    backgroundImageOpacity: theme.backgroundImageOpacity ?? 1,
    backgroundImageBlur: theme.backgroundImageBlur ?? null,
    backgroundImageAdjust: theme.backgroundImageAdjust ?? null,
    lowerThirdBar: theme.lowerThirdBar ?? false,
    lowerThirdBarOpacity: theme.lowerThirdBarOpacity ?? 0.55,
    lowerThirdBarColor: theme.lowerThirdBarColor ?? '#000000',
    customCss: '',
  }
}

export function ensureBackgroundVariants(theme: ThemeConfig): BackgroundVariant[] {
  if (theme.backgroundVariants && theme.backgroundVariants.length > 0) {
    return theme.backgroundVariants
  }
  return [createBackgroundVariantFromTheme(theme)]
}

export function getActiveBackgroundVariant(theme: ThemeConfig): BackgroundVariant {
  const variants = ensureBackgroundVariants(theme)
  const activeId = theme.activeBackgroundVariantId ?? variants[0]?.id
  return variants.find((variant) => variant.id === activeId) ?? variants[0]!
}

export function applyBackgroundVariant(theme: ThemeConfig, variant: BackgroundVariant): ThemeConfig {
  return {
    ...theme,
    backgroundColor: variant.backgroundColor,
    backgroundGradient: variant.backgroundGradient ?? null,
    backgroundImage: variant.backgroundImage ?? null,
    backgroundImageFit: variant.backgroundImageFit ?? 'cover',
    backgroundImageOpacity: variant.backgroundImageOpacity ?? 1,
    backgroundImageBlur: variant.backgroundImageBlur ?? null,
    backgroundImageAdjust: variant.backgroundImageAdjust ?? null,
    lowerThirdBar: variant.lowerThirdBar ?? false,
    lowerThirdBarOpacity: variant.lowerThirdBarOpacity ?? 0.55,
    lowerThirdBarColor: variant.lowerThirdBarColor ?? '#000000',
  }
}

export function createEmptyBackgroundVariant(name: string, index: number): BackgroundVariant {
  return {
    id: `bg-${Date.now()}-${index}`,
    name,
    backgroundColor: '#0f0f14',
    backgroundGradient: null,
    backgroundImage: null,
    backgroundImageFit: 'cover',
    backgroundImageOpacity: 1,
    backgroundImageBlur: null,
    backgroundImageAdjust: null,
    lowerThirdBar: false,
    lowerThirdBarOpacity: 0.55,
    lowerThirdBarColor: '#000000',
    customCss: '',
  }
}

export function duplicateBackgroundVariant(
  variant: BackgroundVariant,
  index: number,
): BackgroundVariant {
  return {
    ...variant,
    id: `bg-${Date.now()}-${index}`,
    name: `${variant.name} (copie)`,
  }
}

export function backgroundVariantCssClass(variantId: string): string {
  return `vc-bg-variant-${variantId.replace(/[^a-zA-Z0-9_-]/g, '-')}`
}

/** Replie les variantes multiples sur une seule variante active (designer simplifié). */
export function collapseBackgroundVariants(theme: ThemeConfig): ThemeConfig {
  const flat = applyBackgroundVariant(theme, getActiveBackgroundVariant(theme))
  const single = createBackgroundVariantFromTheme(
    flat,
    DEFAULT_BACKGROUND_VARIANT_ID,
    'Par défaut',
  )
  return {
    ...flat,
    backgroundVariants: [single],
    activeBackgroundVariantId: single.id,
  }
}
