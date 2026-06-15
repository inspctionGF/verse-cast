import type { ThemeConfig, BackgroundImageFit, WatermarkPosition } from './types.js'
import { verseCastAssetUrl } from './urls.js'

export const BACKGROUND_IMAGE_FIT_OPTIONS: Array<{ id: BackgroundImageFit; label: string }> = [
  { id: 'cover', label: 'Remplir (couverture)' },
  { id: 'contain', label: 'Contenir (image entière)' },
  { id: 'fill', label: 'Étirer' },
  { id: 'none', label: 'Taille originale' },
]

export function resolveOverlayBackground(
  theme: ThemeConfig,
  isBlack: boolean,
  forceTransparent = false,
): string {
  if (isBlack) return '#000000'
  if (forceTransparent || theme.outputTransparent) return 'transparent'
  if (theme.backgroundGradient) return theme.backgroundGradient
  return theme.backgroundColor
}

export function resolveOverlayBackgroundImage(
  theme: ThemeConfig,
  isBlack: boolean,
  forceTransparent = false,
): string | undefined {
  if (isBlack || !theme.backgroundImage) return undefined
  if (forceTransparent || theme.outputTransparent) return undefined
  const src = verseCastAssetUrl(theme.backgroundImage)
  if (!src) return undefined
  return `url(${src})`
}

export function resolveOverlayBackgroundSize(
  theme: ThemeConfig,
  isBlack: boolean,
  forceTransparent = false,
): string | undefined {
  if (isBlack || !theme.backgroundImage) return undefined
  if (forceTransparent || theme.outputTransparent) return undefined
  return theme.backgroundImageFit ?? 'cover'
}

export function resolveOverlayBackgroundOpacity(
  theme: ThemeConfig,
  isBlack: boolean,
  forceTransparent = false,
): number | undefined {
  if (isBlack || !theme.backgroundImage) return undefined
  if (forceTransparent || theme.outputTransparent) return undefined
  return theme.backgroundImageOpacity ?? 1
}

export function resolveVerseTransition(theme: ThemeConfig): string {
  const duration = Math.max(0, theme.transitionMs ?? 0)
  if (theme.transitionType === 'slide') {
    return `transform ${duration}ms ease, opacity ${duration}ms ease`
  }
  return `opacity ${duration}ms ease`
}

export function resolveVerseInitialTransform(theme: ThemeConfig): string {
  return theme.transitionType === 'slide' ? 'translateY(24px)' : 'none'
}

export function resolveVerseVisibleTransform(): string {
  return 'translateY(0)'
}

export interface VerseLayerMotion {
  opacity: number
  transform: string
  transition?: string
}

export function resolveVerseLayerMotion(
  theme: ThemeConfig,
  opacity: number,
  options: { incoming: boolean; transitioning: boolean },
): VerseLayerMotion {
  const entering = options.incoming && opacity < 1
  const animate = options.transitioning
  return {
    opacity,
    transform: entering ? resolveVerseInitialTransform(theme) : resolveVerseVisibleTransform(),
    transition: animate ? resolveVerseTransition(theme) : undefined,
  }
}

export function resolveWatermarkStyle(
  position: WatermarkPosition | undefined,
  compact: boolean,
): Record<string, string | number> {
  const inset = compact ? 16 : 48
  const base: Record<string, string | number> = {
    position: 'absolute',
    maxWidth: compact ? 96 : 220,
    maxHeight: compact ? 96 : 220,
    pointerEvents: 'none',
    objectFit: 'contain',
    zIndex: 8,
  }
  switch (position ?? 'bottom-left') {
    case 'top-left':
      return { ...base, top: inset, left: inset }
    case 'top-right':
      return { ...base, top: inset, right: inset }
    case 'bottom-right':
      return { ...base, bottom: inset, right: inset }
    default:
      return { ...base, bottom: inset, left: inset }
  }
}
