import type { TextAlignOption, ThemeConfig, VersePlacement } from './types.js'

export const VERSE_PLACEMENT_OPTIONS: Array<{ id: VersePlacement; label: string }> = [
  { id: 'center', label: 'Centré' },
  { id: 'lower-third', label: 'Tiers inférieur' },
  { id: 'upper-third', label: 'Tiers supérieur' },
  { id: 'bottom-left', label: 'Bas gauche' },
  { id: 'bottom-right', label: 'Bas droite' },
  { id: 'top-left', label: 'Haut gauche' },
  { id: 'top-right', label: 'Haut droite' },
  { id: 'lower-bar', label: 'Bandeau bas' },
]

export interface VerseBlockLayout {
  justifyContent: 'flex-start' | 'center' | 'flex-end'
  alignItems: 'flex-start' | 'center' | 'flex-end' | 'stretch'
  paddingTop: number
  paddingRight: number
  paddingBottom: number
  paddingLeft: number
  maxWidthPercent: number
  showLowerBar: boolean
}

export function resolveVerseBlockLayout(
  theme: ThemeConfig,
  compact: boolean,
): VerseBlockLayout {
  const placement = theme.versePlacement ?? 'center'
  const safeX = theme.safePaddingX ?? (compact ? 20 : 80)
  const safeY = theme.safePaddingY ?? (compact ? 24 : 96)
  const maxWidth = theme.contentMaxWidth ?? 88
  const extraY = compact ? 16 : 44

  const base: VerseBlockLayout = {
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: safeY,
    paddingRight: safeX,
    paddingBottom: safeY,
    paddingLeft: safeX,
    maxWidthPercent: maxWidth,
    showLowerBar: false,
  }

  switch (placement) {
    case 'lower-third':
      return {
        ...base,
        justifyContent: 'flex-end',
        alignItems: resolveHorizontalAlign(theme.textAlign),
        paddingBottom: safeY + extraY,
        paddingTop: Math.round(safeY * 0.5),
        showLowerBar: theme.lowerThirdBar ?? true,
      }
    case 'upper-third':
      return {
        ...base,
        justifyContent: 'flex-start',
        alignItems: resolveHorizontalAlign(theme.textAlign),
        paddingTop: safeY + extraY,
        paddingBottom: Math.round(safeY * 0.5),
      }
    case 'bottom-left':
      return {
        ...base,
        justifyContent: 'flex-end',
        alignItems: 'flex-start',
        paddingBottom: safeY + (compact ? 8 : 24),
      }
    case 'bottom-right':
      return {
        ...base,
        justifyContent: 'flex-end',
        alignItems: 'flex-end',
        paddingBottom: safeY + (compact ? 8 : 24),
      }
    case 'top-left':
      return {
        ...base,
        justifyContent: 'flex-start',
        alignItems: 'flex-start',
        paddingTop: safeY + (compact ? 8 : 24),
      }
    case 'top-right':
      return {
        ...base,
        justifyContent: 'flex-start',
        alignItems: 'flex-end',
        paddingTop: safeY + (compact ? 8 : 24),
      }
    case 'lower-bar':
      return {
        ...base,
        justifyContent: 'flex-end',
        alignItems: 'stretch',
        paddingBottom: safeY + (compact ? 4 : 12),
        paddingTop: Math.round(safeY * 0.35),
        maxWidthPercent: 100,
        showLowerBar: true,
      }
    default:
      return base
  }
}

function resolveHorizontalAlign(
  align: TextAlignOption | undefined,
): 'flex-start' | 'center' | 'flex-end' {
  if (align === 'left') return 'flex-start'
  if (align === 'right') return 'flex-end'
  return 'center'
}
