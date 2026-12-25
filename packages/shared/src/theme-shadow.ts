import type { ThemeConfig } from './types.js'

export interface TextShadowParams {
  offsetX: number
  offsetY: number
  blur: number
  opacity: number
  color: string
}

export const DEFAULT_TEXT_SHADOW: TextShadowParams = {
  offsetX: 0,
  offsetY: 2,
  blur: 24,
  opacity: 0.6,
  color: '#000000',
}

const SHADOW_PATTERN =
  /^(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px\s+rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)/

export function parseTextShadow(css: string): TextShadowParams {
  const match = css.trim().match(SHADOW_PATTERN)
  if (!match) return { ...DEFAULT_TEXT_SHADOW }
  const [, x, y, blur, r, g, b, a] = match
  const toHex = (value: string) => Number(value).toString(16).padStart(2, '0')
  return {
    offsetX: Number(x),
    offsetY: Number(y),
    blur: Number(blur),
    opacity: Number(a),
    color: `#${toHex(r)}${toHex(g)}${toHex(b)}`,
  }
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const normalized = hex.replace('#', '')
  const value =
    normalized.length === 3
      ? normalized
          .split('')
          .map((char) => char + char)
          .join('')
      : normalized.slice(0, 6)
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  }
}

export function buildTextShadow(params: TextShadowParams): string {
  const { r, g, b } = hexToRgb(params.color)
  return `${params.offsetX}px ${params.offsetY}px ${params.blur}px rgba(${r}, ${g}, ${b}, ${params.opacity})`
}

export function getTextShadowParams(theme: ThemeConfig): TextShadowParams {
  if (
    theme.textShadowOffsetX !== undefined &&
    theme.textShadowOffsetY !== undefined &&
    theme.textShadowBlur !== undefined &&
    theme.textShadowOpacity !== undefined
  ) {
    return {
      offsetX: theme.textShadowOffsetX,
      offsetY: theme.textShadowOffsetY,
      blur: theme.textShadowBlur,
      opacity: theme.textShadowOpacity,
      color: theme.textShadowColor ?? DEFAULT_TEXT_SHADOW.color,
    }
  }
  return parseTextShadow(theme.textShadow)
}

/** Contour dessiné par des ombres nettes : rendu identique dans OBS, NDI et les navigateurs. */
export function buildTextOutline(width: number, color: string): string[] {
  if (width <= 0) return []
  const steps = Math.max(8, Math.ceil(width * 4))
  return Array.from({ length: steps }, (_, index) => {
    const angle = (index / steps) * Math.PI * 2
    return `${(Math.cos(angle) * width).toFixed(2)}px ${(Math.sin(angle) * width).toFixed(2)}px 0 ${color}`
  })
}

export function resolveTextShadow(theme: ThemeConfig): string {
  return [...buildTextOutline(theme.outlineWidth ?? 0, theme.outlineColor ?? '#000000'), buildTextShadow(getTextShadowParams(theme))].join(', ')
}

export function applyTextShadowParams(
  theme: ThemeConfig,
  params: Partial<TextShadowParams>,
): ThemeConfig {
  const current = getTextShadowParams(theme)
  const next = { ...current, ...params }
  return {
    ...theme,
    textShadowOffsetX: next.offsetX,
    textShadowOffsetY: next.offsetY,
    textShadowBlur: next.blur,
    textShadowOpacity: next.opacity,
    textShadowColor: next.color,
    textShadow: buildTextShadow(next),
  }
}
