import type { FontPresetId, ThemeConfig } from './types.js'

export const FONT_PRESET_OPTIONS: Array<{ id: FontPresetId; label: string; family: string }> = [
  { id: 'dm-sans', label: 'DM Sans', family: "'DM Sans', system-ui, sans-serif" },
  { id: 'space-grotesk', label: 'Space Grotesk', family: "'Space Grotesk', system-ui, sans-serif" },
  { id: 'jetbrains-mono', label: 'JetBrains Mono', family: "'JetBrains Mono', ui-monospace, monospace" },
  { id: 'playfair', label: 'Playfair Display', family: "'Playfair Display', Georgia, serif" },
  { id: 'custom', label: 'Personnalisée', family: '' },
]

export function resolveFontFamily(preset: FontPresetId | undefined, customFamily: string): string {
  if (preset && preset !== 'custom') {
    const match = FONT_PRESET_OPTIONS.find((item) => item.id === preset)
    if (match?.family) return match.family
  }
  return customFamily
}

/** Formate un nom de police système pour CSS font-family. */
export function formatInstalledFontFamily(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return 'system-ui, sans-serif'
  const needsQuotes = /[\s,]/.test(trimmed)
  const quoted = needsQuotes ? `'${trimmed.replace(/'/g, "\\'")}'` : trimmed
  return `${quoted}, system-ui, sans-serif`
}

/** Extrait le premier nom de famille d'une chaîne font-family CSS. */
export function extractInstalledFontName(fontFamily: string): string | null {
  const trimmed = fontFamily.trim()
  if (!trimmed) return null
  const quoted = trimmed.match(/^'((?:\\'|[^'])*)'|^"((?:\\"|[^"])*)"/)
  if (quoted) return (quoted[1] ?? quoted[2] ?? '').replace(/\\'/g, "'")
  const bare = trimmed.split(',')[0]?.trim()
  return bare || null
}

export const FONT_PICKER_PRESET_PREFIX = 'preset:'
/** @deprecated Utiliser FONT_PICKER_GOOGLE_PREFIX — conservé pour les thèmes existants. */
export const FONT_PICKER_INSTALLED_PREFIX = 'installed:'
export const FONT_PICKER_GOOGLE_PREFIX = 'google:'
export const FONT_PICKER_MANUAL_VALUE = 'custom:manual'

export function buildGoogleFontsCssUrl(
  family: string,
  weights = '300;400;500;600;700;800',
): string {
  const trimmed = family.trim()
  if (!trimmed) return ''
  return `https://fonts.googleapis.com/css2?family=${encodeURIComponent(trimmed)}:wght@${weights}&display=swap`
}

export function getThemePrimaryFontFamily(
  fontPreset: FontPresetId | undefined,
  fontFamily: string,
): string | null {
  if (fontPreset && fontPreset !== 'custom') {
    const match = FONT_PRESET_OPTIONS.find((item) => item.id === fontPreset)
    if (match?.family) return extractInstalledFontName(match.family)
  }
  return extractInstalledFontName(fontFamily)
}

export function getThemePrimaryFontFamilyFromConfig(theme: ThemeConfig): string | null {
  return getThemePrimaryFontFamily(theme.fontPreset, theme.fontFamily)
}
