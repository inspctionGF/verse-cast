import type { BackgroundVariant, ThemeConfig } from './types.js'

export function backgroundImageFileLabel(url: string | null | undefined): string | null {
  if (!url) return null
  const segment = url.split('/').filter(Boolean).pop()
  return segment ? decodeURIComponent(segment) : null
}

export function updateActiveVariantField<K extends keyof BackgroundVariant>(
  theme: ThemeConfig,
  field: K,
  value: BackgroundVariant[K],
): ThemeConfig {
  const variants = theme.backgroundVariants ?? []
  const activeId = theme.activeBackgroundVariantId ?? variants[0]?.id
  if (!activeId || variants.length === 0) {
    return { ...theme, [field]: value } as ThemeConfig
  }

  const nextVariants = variants.map((variant) =>
    variant.id === activeId ? { ...variant, [field]: value } : variant,
  )

  const activeVariant = nextVariants.find((variant) => variant.id === activeId)
  const nextTheme: ThemeConfig = {
    ...theme,
    backgroundVariants: nextVariants,
    activeBackgroundVariantId: activeId,
  }

  if (!activeVariant) return nextTheme

  if (field === 'backgroundColor') nextTheme.backgroundColor = value as ThemeConfig['backgroundColor']
  if (field === 'backgroundGradient') nextTheme.backgroundGradient = value as ThemeConfig['backgroundGradient']
  if (field === 'backgroundImage') nextTheme.backgroundImage = value as ThemeConfig['backgroundImage']
  if (field === 'backgroundImageFit') nextTheme.backgroundImageFit = value as ThemeConfig['backgroundImageFit']
  if (field === 'backgroundImageOpacity') {
    nextTheme.backgroundImageOpacity = value as ThemeConfig['backgroundImageOpacity']
  }
  if (field === 'backgroundImageBlur') nextTheme.backgroundImageBlur = value as ThemeConfig['backgroundImageBlur']
  if (field === 'backgroundImageAdjust') nextTheme.backgroundImageAdjust = value as ThemeConfig['backgroundImageAdjust']
  if (field === 'lowerThirdBar') nextTheme.lowerThirdBar = value as ThemeConfig['lowerThirdBar']
  if (field === 'lowerThirdBarOpacity') {
    nextTheme.lowerThirdBarOpacity = value as ThemeConfig['lowerThirdBarOpacity']
  }
  if (field === 'lowerThirdBarColor') {
    nextTheme.lowerThirdBarColor = value as ThemeConfig['lowerThirdBarColor']
  }

  return nextTheme
}
