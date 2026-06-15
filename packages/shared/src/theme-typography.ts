import { DEFAULT_THEME } from './themes.js'
import type { ThemeConfig } from './types.js'

export interface VerseTypography {
  verseFontSize: number
  referenceFontSize: number
  badgeFontSize: number
  placeholderTitleFontSize: number
  placeholderBodyFontSize: number
}

/** Ratios calibrés sur DEFAULT_THEME.fontSize (56px @ 1080p). */
const REFERENCE_RATIO_SINGLE = 42 / 56
const REFERENCE_RATIO_DUAL = 34 / 56
const DUAL_VERSE_RATIO = 0.72
const COMPACT_PREVIEW_SCALE = 0.5
const BADGE_RATIO = 18 / 56
const BADGE_RATIO_COMPACT = 10 / 56
const PLACEHOLDER_TITLE_RATIO = 28 / 56
const PLACEHOLDER_TITLE_RATIO_COMPACT = 12 / 56
const PLACEHOLDER_BODY_RATIO = 22 / 56
const PLACEHOLDER_BODY_RATIO_COMPACT = 10 / 56

export function resolveVerseTypography(
  theme: ThemeConfig,
  options: { compact?: boolean; dual?: boolean } = {},
): VerseTypography {
  const compact = options.compact ?? false
  const dual = options.dual ?? false
  const fontSize = theme.fontSize ?? DEFAULT_THEME.fontSize
  const refScale = theme.referenceScale ?? 1
  const canvasScale = compact ? COMPACT_PREVIEW_SCALE : 1

  const verseBase = dual ? fontSize * DUAL_VERSE_RATIO : fontSize
  const referenceBase = dual ? fontSize * REFERENCE_RATIO_DUAL : fontSize * REFERENCE_RATIO_SINGLE

  return {
    verseFontSize: verseBase * canvasScale,
    referenceFontSize: referenceBase * refScale * canvasScale,
    badgeFontSize: fontSize * (compact ? BADGE_RATIO_COMPACT : BADGE_RATIO),
    placeholderTitleFontSize:
      fontSize * (compact ? PLACEHOLDER_TITLE_RATIO_COMPACT : PLACEHOLDER_TITLE_RATIO),
    placeholderBodyFontSize:
      fontSize * (compact ? PLACEHOLDER_BODY_RATIO_COMPACT : PLACEHOLDER_BODY_RATIO),
  }
}
