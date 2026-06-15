import type {
  ContentPaneLayout,
  ThemeConfig,
  VerseContainerContent,
  VerseContainerStyle,
  VerseContentBoxStyle,
} from './types.js'
import type { OverlayStyle } from './content-panes.js'

export type VerseContentBoxKind = 'reference' | 'verse-body'

function hexToRgba(hex: string, alpha: number): string {
  const normalized = hex.replace('#', '')
  const value =
    normalized.length === 3
      ? normalized
          .split('')
          .map((char) => char + char)
          .join('')
      : normalized.slice(0, 6)
  const r = Number.parseInt(value.slice(0, 2), 16)
  const g = Number.parseInt(value.slice(2, 4), 16)
  const b = Number.parseInt(value.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export const DEFAULT_REFERENCE_BOX_LAYOUT: ContentPaneLayout = {
  top: 8,
  left: 6,
  width: 50,
  height: 0,
  zIndex: 3,
}

export const DEFAULT_VERSE_BODY_BOX_LAYOUT: ContentPaneLayout = {
  top: 20,
  left: 6,
  width: 88,
  height: 62,
  zIndex: 3,
}

/** Panneaux référence et corps : épousent le texte ; width/height du layout = limites max. */
export function isVerseContentBoxAutoSized(_kind: VerseContentBoxKind): boolean {
  return true
}

/** @deprecated Utiliser isVerseContentBoxAutoSized */
export function isReferenceBoxAutoSized(kind: VerseContentBoxKind): boolean {
  return isVerseContentBoxAutoSized(kind)
}

export function getVerseContentBoxStyle(
  theme: ThemeConfig,
  kind: VerseContentBoxKind,
): VerseContentBoxStyle | undefined {
  return kind === 'reference' ? theme.referenceBox : theme.verseBodyBox
}

export function getVerseContentBoxLayout(
  box: VerseContentBoxStyle | undefined,
  kind: VerseContentBoxKind,
): ContentPaneLayout {
  if (box?.layout) return box.layout
  return kind === 'reference' ? DEFAULT_REFERENCE_BOX_LAYOUT : DEFAULT_VERSE_BODY_BOX_LAYOUT
}

export function isVerseContentBoxEnabled(
  theme: ThemeConfig,
  kind: VerseContentBoxKind,
): boolean {
  const box = getVerseContentBoxStyle(theme, kind)
  return Boolean(box?.enabled)
}

/** Au moins un panneau référence/corps utilise un placement absolu sur la scène. */
export function usesVerseContentBoxLayout(theme: ThemeConfig): boolean {
  return Boolean(
    (theme.referenceBox?.enabled && theme.referenceBox.layout) ||
      (theme.verseBodyBox?.enabled && theme.verseBodyBox.layout),
  )
}

function resolveBackgroundColor(color: string, opacity: number): string {
  if (color.startsWith('rgba(') || color.startsWith('rgb(')) {
    return color
  }
  if (color.startsWith('#')) {
    return hexToRgba(color, opacity)
  }
  return color
}

export function verseContentBoxWithoutLayout(box: VerseContentBoxStyle): VerseContentBoxStyle {
  const { layout: _layout, ...rest } = box
  return rest
}

export function resolvePaneBadgeChromeStyle(
  box: VerseContentBoxStyle | undefined,
  compact: boolean,
): OverlayStyle | null {
  if (!box?.enabled) return null
  return resolveBoxChromeStyle(box, compact, 'reference')
}

function resolveBoxChromeStyle(
  box: VerseContentBoxStyle,
  compact: boolean,
  kind: VerseContentBoxKind = 'verse-body',
): OverlayStyle {
  const scale = compact ? 0.5 : 1
  const paddingX = (box.paddingX ?? 24) * scale
  const paddingY = (box.paddingY ?? 16) * scale
  const borderWidth = (box.borderWidth ?? 0) * scale
  const borderRadius = (box.borderRadius ?? 12) * scale
  const backgroundColor = resolveBackgroundColor(
    box.backgroundColor ?? '#000000',
    box.backgroundOpacity ?? 0.55,
  )
  const borderColor = box.borderColor ?? 'rgba(255,255,255,0.12)'
  const autoSize = isVerseContentBoxAutoSized(kind)

  const style: OverlayStyle = {
    boxSizing: 'border-box',
    backgroundColor,
    border:
      borderWidth > 0 ? `${borderWidth}px solid ${borderColor}` : undefined,
    borderRadius: `${borderRadius}px`,
    padding: `${paddingY}px ${paddingX}px`,
    overflow: autoSize ? 'visible' : 'hidden',
  }

  if (!autoSize) {
    style.width = '100%'
    style.height = '100%'
  }

  if (box.backdropBlur && box.backdropBlur > 0) {
    style.backdropFilter = `blur(${box.backdropBlur}px)`
  }

  return style
}

/** Style de placement % sur la scène (avec fond/padding si activé). */
export function resolveVerseContentBoxPanelStyle(
  box: VerseContentBoxStyle | undefined,
  compact: boolean,
  kind: VerseContentBoxKind,
  textAlign: ThemeConfig['textAlign'] = 'left',
): OverlayStyle {
  const layout = getVerseContentBoxLayout(box, kind)
  const autoSize = isVerseContentBoxAutoSized(kind)
  const isReference = kind === 'reference'

  const position: OverlayStyle = {
    position: 'absolute',
    top: `${layout.top}%`,
    left: `${layout.left}%`,
    zIndex: layout.zIndex ?? 3,
    boxSizing: 'border-box',
    display: 'inline-flex',
    flexDirection: 'column',
    justifyContent: 'flex-start',
    alignItems:
      textAlign === 'center' ? 'center' : textAlign === 'right' ? 'flex-end' : 'flex-start',
    pointerEvents: 'none',
    overflow: autoSize ? 'visible' : 'hidden',
    width: 'fit-content',
    maxWidth: `${layout.width || (isReference ? 50 : 88)}%`,
    height: 'auto',
  }

  if (!isReference && layout.height > 0) {
    position.maxHeight = `${layout.height}%`
    position.overflow = 'auto'
  }

  if (!box?.enabled) return position

  const merged: OverlayStyle = {
    ...position,
    ...resolveBoxChromeStyle(box, compact, kind),
  }

  merged.width = 'fit-content'
  merged.maxWidth = `${layout.width || (isReference ? 50 : 88)}%`
  merged.height = 'auto'
  merged.display = 'inline-flex'

  if (!isReference && layout.height > 0) {
    merged.maxHeight = `${layout.height}%`
    merged.overflow = 'auto'
  }

  return merged
}

/** Style complet du panneau positionné (fond + padding + placement %). */
export function resolveVerseContentBoxContainerStyle(
  box: VerseContentBoxStyle | undefined,
  compact: boolean,
  kind: VerseContentBoxKind,
  textAlign: ThemeConfig['textAlign'] = 'left',
): OverlayStyle | null {
  if (!box?.enabled) return null
  return resolveVerseContentBoxPanelStyle(box, compact, kind, textAlign)
}

/** Style boîte inline dans le layout classique (sans placement absolu). */
export function resolveVerseContentBoxStyle(
  box: VerseContentBoxStyle | undefined,
  compact: boolean,
  kind: VerseContentBoxKind,
): OverlayStyle | null {
  if (!box?.enabled) return null
  if (box.layout) return null

  const chrome = resolveBoxChromeStyle(box, compact, kind)
  return {
    ...chrome,
    width: 'fit-content',
    maxWidth: '100%',
    height: 'auto',
  }
}

export function verseContentBoxClassName(kind: VerseContentBoxKind): string {
  return kind === 'reference' ? 'vc-verse-box-reference' : 'vc-verse-box-body'
}

export const DEFAULT_REFERENCE_BOX: VerseContentBoxStyle = {
  enabled: false,
  backgroundColor: '#7f1d1d',
  backgroundOpacity: 0.92,
  borderColor: 'rgba(255,255,255,0.14)',
  borderWidth: 0,
  borderRadius: 4,
  paddingX: 16,
  paddingY: 8,
  backdropBlur: 0,
}

export const DEFAULT_VERSE_BODY_BOX: VerseContentBoxStyle = {
  enabled: false,
  backgroundColor: '#fbbf24',
  backgroundOpacity: 0.88,
  borderColor: 'rgba(255,255,255,0.12)',
  borderWidth: 0,
  borderRadius: 4,
  paddingX: 24,
  paddingY: 20,
  backdropBlur: 0,
}

export function createDefaultVerseContentBoxes(): {
  referenceBox: VerseContentBoxStyle
  verseBodyBox: VerseContentBoxStyle
} {
  return {
    referenceBox: {
      ...DEFAULT_REFERENCE_BOX,
      enabled: true,
      layout: { ...DEFAULT_REFERENCE_BOX_LAYOUT },
    },
    verseBodyBox: {
      ...DEFAULT_VERSE_BODY_BOX,
      enabled: true,
      layout: { ...DEFAULT_VERSE_BODY_BOX_LAYOUT },
    },
  }
}

export const DEFAULT_VERSE_CONTAINER_LAYOUT: ContentPaneLayout = {
  top: 58,
  left: 6,
  width: 88,
  height: 0,
  zIndex: 3,
}

export const DEFAULT_VERSE_CONTAINER: VerseContainerStyle = {
  enabled: false,
  backgroundColor: '#000000',
  backgroundOpacity: 0.65,
  borderColor: 'rgba(255,255,255,0.12)',
  borderWidth: 0,
  borderRadius: 8,
  paddingX: 32,
  paddingY: 24,
  backdropBlur: 8,
  gap: 12,
  contents: ['reference', 'verse-body'],
}

export function getVerseContainerContents(
  container: VerseContainerStyle | undefined,
): VerseContainerContent[] {
  if (container?.contents?.length) return container.contents
  return ['reference', 'verse-body']
}

export function isVerseContainerEnabled(theme: ThemeConfig): boolean {
  return Boolean(theme.verseContainer?.enabled)
}

export function usesVerseContainerFreeLayout(theme: ThemeConfig): boolean {
  return Boolean(theme.verseContainer?.enabled && theme.verseContainer.layout)
}

export function verseContainerClassName(): string {
  return 'vc-verse-container'
}

export function resolveVerseContainerPanelStyle(
  container: VerseContainerStyle | undefined,
  compact: boolean,
  textAlign: ThemeConfig['textAlign'] = 'left',
): OverlayStyle {
  const layout = container?.layout ?? DEFAULT_VERSE_CONTAINER_LAYOUT
  const scale = compact ? 0.5 : 1
  const gap = (container?.gap ?? DEFAULT_VERSE_CONTAINER.gap ?? 12) * scale

  const position: OverlayStyle = {
    position: 'absolute',
    top: `${layout.top}%`,
    left: `${layout.left}%`,
    zIndex: layout.zIndex ?? 3,
    boxSizing: 'border-box',
    display: 'inline-flex',
    flexDirection: 'column',
    justifyContent: 'flex-start',
    alignItems:
      textAlign === 'center' ? 'center' : textAlign === 'right' ? 'flex-end' : 'flex-start',
    pointerEvents: 'none',
    overflow: 'visible',
    width: 'fit-content',
    maxWidth: `${layout.width || 88}%`,
    height: 'auto',
    gap: `${gap}px`,
  }

  if (layout.height > 0) {
    position.maxHeight = `${layout.height}%`
    position.overflow = 'auto'
  }

  if (!container?.enabled) return position

  const chrome = resolveBoxChromeStyle(
    { ...DEFAULT_VERSE_CONTAINER, ...container },
    compact,
    'verse-body',
  )

  return {
    ...position,
    ...chrome,
    width: 'fit-content',
    maxWidth: `${layout.width || 88}%`,
    height: 'auto',
    display: 'inline-flex',
    flexDirection: 'column',
    gap: `${gap}px`,
  }
}

/** Style inline du conteneur (sans placement absolu, suit la position du verset). */
export function resolveVerseContainerInlineStyle(
  container: VerseContainerStyle | undefined,
  compact: boolean,
): OverlayStyle | null {
  if (!container?.enabled) return null
  const scale = compact ? 0.5 : 1
  const gap = (container.gap ?? DEFAULT_VERSE_CONTAINER.gap ?? 12) * scale
  const chrome = resolveBoxChromeStyle(
    { ...DEFAULT_VERSE_CONTAINER, ...container },
    compact,
    'verse-body',
  )
  return {
    ...chrome,
    display: 'flex',
    flexDirection: 'column',
    gap: `${gap}px`,
    width: '100%',
    maxWidth: '100%',
    height: 'auto',
    boxSizing: 'border-box',
  }
}
