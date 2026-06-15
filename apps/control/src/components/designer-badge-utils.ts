import { hexToRgba } from '@verse-cast/shared'

export function normalizeHexColor(color: string): string {
  if (!color.startsWith('#')) return '#ffffff'
  const normalized = color.replace('#', '')
  if (normalized.length === 3) {
    return `#${normalized
      .split('')
      .map((char) => char + char)
      .join('')}`
  }
  return `#${normalized.slice(0, 6)}`
}

export function parseColorAlpha(
  color: string,
  fallbackHex = '#ffffff',
  fallbackAlpha = 1,
): { hex: string; alpha: number } {
  const trimmed = color.trim()
  const rgbaMatch = trimmed.match(
    /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/,
  )
  if (rgbaMatch) {
    const r = Number(rgbaMatch[1])
    const g = Number(rgbaMatch[2])
    const b = Number(rgbaMatch[3])
    const alpha = rgbaMatch[4] !== undefined ? Number(rgbaMatch[4]) : 1
    const hex = `#${[r, g, b]
      .map((value) => value.toString(16).padStart(2, '0'))
      .join('')}`
    return { hex, alpha }
  }
  if (trimmed.startsWith('#')) {
    return { hex: normalizeHexColor(trimmed), alpha: fallbackAlpha }
  }
  return { hex: fallbackHex, alpha: fallbackAlpha }
}

export function buildRgbaColor(hex: string, alpha: number): string {
  return hexToRgba(normalizeHexColor(hex), alpha)
}
