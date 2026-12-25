import type { ContentPane, ContentPaneStyle, ContentPaneType, ThemeConfig, VersePayload } from './types.js'
import { resolveVerseBlockLayout } from './theme-layout.js'
import { resolveVerseTypography } from './theme-typography.js'
import { resolveTextShadow } from './theme-shadow.js'
import { displayVerseText, translationBadgeLabel } from './verse-text.js'
import { verseCastAssetUrl } from './urls.js'
import {
  backgroundVariantCssClass,
  getActiveBackgroundVariant,
} from './theme-background-variants.js'
import {
  DEFAULT_REFERENCE_BOX,
  resolvePaneBadgeChromeStyle,
  verseContentBoxWithoutLayout,
} from './verse-content-boxes.js'

export const CONTENT_PANE_TYPE_LABELS: Record<ContentPaneType, string> = {
  reference: 'Référence',
  'verse-body': 'Corps du verset',
  'translation-badge': 'Badge traduction',
  watermark: 'Filigrane',
  'static-text': 'Texte statique',
  'custom-html': 'HTML personnalisé',
}

export const ADDABLE_BADGE_PANE_TYPES: ContentPaneType[] = ['translation-badge', 'static-text']

export const OVERLAY_PANE_TYPES: ContentPaneType[] = [
  'translation-badge',
  'static-text',
  'watermark',
  'custom-html',
]

export const BADGE_CAPABLE_PANE_TYPES: ContentPaneType[] = [
  'reference',
  'translation-badge',
  'static-text',
]

const CORE_VERSE_PANE_TYPES: ContentPaneType[] = ['reference', 'verse-body']

export function isOverlayContentPane(pane: ContentPane): boolean {
  return OVERLAY_PANE_TYPES.includes(pane.type)
}

export function getOverlayContentPanes(panes: ContentPane[] | undefined): ContentPane[] {
  return (panes ?? []).filter(isOverlayContentPane)
}

export function usesOverlayContentPanes(theme: ThemeConfig): boolean {
  return getOverlayContentPanes(theme.contentPanes).length > 0
}

export function applyReferenceBoxFromContentPanes(theme: ThemeConfig): ThemeConfig {
  const refPane = theme.contentPanes?.find((pane) => pane.type === 'reference')
  if (!refPane?.box) return theme
  return { ...theme, referenceBox: refPane.box }
}

/** Migre les anciens thèmes : référence/corps restent en layout classique, seuls les badges overlay persistent. */
export function normalizeOverlayContentPanes(theme: ThemeConfig): ThemeConfig {
  const panes = theme.contentPanes
  if (!panes?.length) return theme

  const refPane = panes.find((pane) => pane.type === 'reference')
  const overlayPanes = getOverlayContentPanes(panes)
  let next = applyReferenceBoxFromContentPanes(theme)

  if (refPane || panes.some((pane) => pane.type === 'verse-body')) {
    next = {
      ...next,
      contentPanes: overlayPanes.length > 0 ? overlayPanes : undefined,
    }
  }

  return next
}

export type OverlayStyle = Record<string, string | number | undefined>

export interface VersePaneContext {
  verses: VersePayload[]
  layout: 'single' | 'dual'
  isDual: boolean
  compact: boolean
}

export interface ResolvedPaneRenderItem {
  pane: ContentPane
  key: string
  className: string
  style: OverlayStyle
  textStyle?: OverlayStyle
  content: PaneRenderContent
}

export type PaneRenderContent =
  | { kind: 'text'; text: string }
  | { kind: 'html'; html: string }
  | { kind: 'image'; src: string; imageStyle: OverlayStyle }
  | { kind: 'none' }

function paneClassName(paneId: string): string {
  return `vc-pane-${paneId.replace(/[^a-zA-Z0-9_-]/g, '-')}`
}

export function contentPaneCssClass(paneId: string): string {
  return paneClassName(paneId)
}

function pct(value: number): string {
  return `${value}%`
}

export function resolvePaneLayoutStyle(pane: ContentPane, compact: boolean): OverlayStyle {
  const scale = compact ? 1 : 1
  return {
    position: 'absolute',
    top: pct(pane.layout.top * scale),
    left: pct(pane.layout.left * scale),
    width: pct(pane.layout.width * scale),
    height: pct(pane.layout.height * scale),
    zIndex: pane.layout.zIndex ?? 2,
    boxSizing: 'border-box',
    overflow: 'hidden',
    pointerEvents: 'none',
  }
}

function resolvePaneBadgeLayoutStyle(pane: ContentPane, compact: boolean): OverlayStyle {
  const scale = compact ? 1 : 1
  return {
    position: 'absolute',
    top: pct(pane.layout.top * scale),
    left: pct(pane.layout.left * scale),
    zIndex: pane.layout.zIndex ?? 2,
    boxSizing: 'border-box',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 'fit-content',
    maxWidth: pct(pane.layout.width * scale),
    height: 'auto',
    overflow: 'visible',
    pointerEvents: 'none',
  }
}

function resolvePaneFlexAlign(textAlign: ContentPaneStyle['textAlign'] | ThemeConfig['textAlign']) {
  return textAlign === 'left' ? 'flex-start' : textAlign === 'right' ? 'flex-end' : 'center'
}

function buildPaneRenderStyles(
  pane: ContentPane,
  theme: ThemeConfig,
  context: VersePaneContext,
): { style: OverlayStyle; textStyle?: OverlayStyle } {
  const textAlign = pane.style?.textAlign ?? theme.textAlign ?? 'center'
  const textStyle = resolvePaneTextStyle(theme, pane, context.compact, context.isDual)
  const boxChrome = resolvePaneBadgeChromeStyle(pane.box, context.compact)
  const isCoreVersePane = CORE_VERSE_PANE_TYPES.includes(pane.type)

  if (pane.box?.enabled && boxChrome) {
    if (isCoreVersePane) {
      return {
        style: {
          ...resolvePaneLayoutStyle(pane, context.compact),
          display: 'flex',
          alignItems: 'center',
          justifyContent: resolvePaneFlexAlign(textAlign),
          overflow: 'visible',
        },
        textStyle: {
          ...boxChrome,
          ...textStyle,
          margin: 0,
          width: 'fit-content',
          maxWidth: '100%',
          whiteSpace: pane.type === 'reference' ? 'nowrap' : pane.type === 'verse-body' ? 'pre-line' : undefined,
        },
      }
    }

    return {
      style: {
        ...resolvePaneBadgeLayoutStyle(pane, context.compact),
        ...boxChrome,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: resolvePaneFlexAlign(textAlign),
      },
      textStyle: {
        ...textStyle,
        margin: 0,
        width: 'auto',
        maxWidth: '100%',
        whiteSpace: pane.type === 'reference' ? 'nowrap' : pane.type === 'verse-body' ? 'pre-line' : undefined,
      },
    }
  }

  // Un texte garde la même place avec ou sans cadre ; une image s'inscrit dans les dimensions choisies.
  const isLabel = pane.type === 'static-text' || pane.type === 'translation-badge'
  return {
    style: {
      ...textStyle,
      ...(isLabel ? resolvePaneBadgeLayoutStyle(pane, context.compact) : resolvePaneLayoutStyle(pane, context.compact)),
      display: 'flex',
      alignItems: 'center',
      justifyContent: resolvePaneFlexAlign(textAlign),
    },
  }
}

function resolvePaneTextStyle(
  theme: ThemeConfig,
  pane: ContentPane,
  compact: boolean,
  dual: boolean,
): OverlayStyle {
  const typography = resolveVerseTypography(theme, { compact, dual })
  const textShadow = pane.style?.textShadow ?? resolveTextShadow(theme)
  const style: OverlayStyle = {
    margin: 0,
    width: '100%',
    height: '100%',
    textShadow,
    textAlign: pane.style?.textAlign ?? theme.textAlign ?? 'center',
    lineHeight: pane.style?.lineHeight ?? theme.lineHeight,
    fontWeight: pane.style?.fontWeight ?? theme.fontWeight,
    letterSpacing:
      pane.style?.letterSpacing !== undefined
        ? `${pane.style.letterSpacing}em`
        : theme.letterSpacing !== undefined
          ? `${theme.letterSpacing}em`
          : undefined,
    opacity: pane.style?.opacity,
    padding: pane.style?.padding !== undefined ? `${pane.style.padding}px` : undefined,
  }

  if (pane.type === 'reference') {
    style.color = pane.style?.color ?? theme.referenceColor
    style.fontSize = pane.style?.fontSize ?? typography.referenceFontSize
    style.fontWeight = pane.style?.fontWeight ?? Math.min(800, theme.fontWeight + 100)
    style.letterSpacing = pane.style?.letterSpacing !== undefined
      ? `${pane.style.letterSpacing}em`
      : '0.04em'
  } else if (pane.type === 'verse-body') {
    style.color = pane.style?.color ?? theme.textColor
    style.fontSize = pane.style?.fontSize ?? typography.verseFontSize
    style.whiteSpace = 'pre-line'
  } else if (pane.type === 'translation-badge') {
    style.color = pane.style?.color ?? theme.textColor
    style.fontSize = pane.style?.fontSize ?? typography.badgeFontSize
    style.fontWeight = pane.style?.fontWeight ?? 700
    style.textTransform = 'uppercase'
    style.letterSpacing = '0.14em'
    style.opacity = (pane.style?.opacity ?? 1) * 0.7
  } else {
    style.color = pane.style?.color ?? theme.textColor
    style.fontSize = pane.style?.fontSize ?? typography.verseFontSize
  }

  return style
}

const HTML_ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ENTITIES[char]!)
}

function htmlVerseText(verse: VersePayload): string {
  return escapeHtml(displayVerseText(verse)).replace(/\n/g, '<br>')
}

export function interpolatePaneTemplate(
  template: string,
  verses: VersePayload[],
  slot: number,
): string {
  const verse = verses[slot]
  if (!verse) return template

  const replacements: Record<string, string> = {
    '{{reference}}': escapeHtml(verse.reference),
    '{{text}}': htmlVerseText(verse),
    '{{translation}}': verse.translationCode,
    '{{translationCode}}': verse.translationCode,
  }

  verses.forEach((item, index) => {
    replacements[`{{reference_${index}}}`] = escapeHtml(item.reference)
    replacements[`{{text_${index}}}`] = htmlVerseText(item)
    replacements[`{{translation_${index}}}`] = item.translationCode
  })

  let result = template
  for (const [key, value] of Object.entries(replacements)) {
    result = result.split(key).join(value)
  }
  return result
}

function stripScriptTags(html: string): string {
  return html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
}

function resolveVerseSlots(pane: ContentPane, context: VersePaneContext): number[] {
  if (!context.isDual) return [0]
  if (pane.verseSlot === 0) return [0]
  if (pane.verseSlot === 1) return [1]
  if (pane.verseSlot === 'all') return [0, 1]
  return [0]
}

function resolvePaneContent(
  pane: ContentPane,
  theme: ThemeConfig,
  context: VersePaneContext,
  slot: number,
): PaneRenderContent {
  const verses = context.verses
  const verse = verses[slot]

  switch (pane.type) {
    case 'reference':
      if (!verse?.reference) return { kind: 'none' }
      return { kind: 'text', text: verse.reference }
    case 'verse-body':
      if (!verse) return { kind: 'none' }
      return { kind: 'text', text: displayVerseText(verse) }
    case 'translation-badge': {
      if (theme.showTranslationBadge === false) return { kind: 'none' }
      const label = translationBadgeLabel(verses)
      if (!label) return { kind: 'none' }
      return { kind: 'text', text: label }
    }
    case 'watermark': {
      const src = verseCastAssetUrl(theme.watermarkUrl)
      if (!src) return { kind: 'none' }
      return {
        kind: 'image',
        src,
        // Le cadre de l'élément donne déjà la position : l'image s'y inscrit en entier.
        imageStyle: {
          display: 'block',
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          objectPosition: 'left top',
          opacity: theme.watermarkOpacity ?? 0.35,
        },
      }
    }
    case 'static-text':
      return { kind: 'text', text: pane.staticText ?? '' }
    case 'custom-html': {
      const html = stripScriptTags(
        interpolatePaneTemplate(pane.customHtml ?? '', verses, slot),
      )
      return { kind: 'html', html }
    }
    default:
      return { kind: 'none' }
  }
}

export function resolvePaneRenderItems(
  pane: ContentPane,
  theme: ThemeConfig,
  context: VersePaneContext,
): ResolvedPaneRenderItem[] {
  if (!pane.visible) return []

  const isVerseBound =
    pane.type === 'reference' ||
    pane.type === 'verse-body' ||
    (pane.type === 'custom-html' && pane.verseSlot !== undefined)

  if (isVerseBound && pane.type !== 'translation-badge') {
    const slots = resolveVerseSlots(pane, context)
    const items: ResolvedPaneRenderItem[] = []
    for (const slot of slots) {
      const content = resolvePaneContent(pane, theme, context, slot)
      if (content.kind === 'none') continue
      items.push({
        pane,
        key: `${pane.id}-${slot}`,
        className: paneClassName(pane.id),
        ...buildPaneRenderStyles(pane, theme, context),
        content,
      })
    }
    return items
  }

  const content = resolvePaneContent(pane, theme, context, 0)
  if (content.kind === 'none') return []

  return [
    {
      pane,
      key: pane.id,
      className: paneClassName(pane.id),
      ...(() => {
        const styles = buildPaneRenderStyles(pane, theme, context)
        return {
          style: {
            ...styles.style,
            display: content.kind === 'image' ? 'block' : styles.style.display,
          },
          textStyle: styles.textStyle,
        }
      })(),
      content,
    },
  ]
}

export function resolveSortedContentPanes(panes: ContentPane[]): ContentPane[] {
  return [...panes].sort((a, b) => (a.layout.zIndex ?? 0) - (b.layout.zIndex ?? 0))
}

export function createDefaultContentPanes(theme: ThemeConfig): ContentPane[] {
  const layout = resolveVerseBlockLayout(theme, false)
  const paddingTopPct = (layout.paddingTop / 1080) * 100
  const paddingLeftPct = (layout.paddingLeft / 1920) * 100
  const paddingRightPct = (layout.paddingRight / 1920) * 100
  const paddingBottomPct = (layout.paddingBottom / 1080) * 100

  const contentTop = paddingTopPct
  const contentLeft = paddingLeftPct
  const contentWidth = 100 - paddingLeftPct - paddingRightPct
  const contentHeight = 100 - paddingTopPct - paddingBottomPct

  const panes: ContentPane[] = [
    {
      id: 'pane-reference',
      name: 'Référence',
      type: 'reference',
      visible: true,
      layout: {
        top: contentTop,
        left: contentLeft,
        width: contentWidth,
        height: contentHeight * 0.18,
        zIndex: 3,
      },
    },
    {
      id: 'pane-verse-body',
      name: 'Corps du verset',
      type: 'verse-body',
      visible: true,
      layout: {
        top: contentTop + contentHeight * 0.16,
        left: contentLeft,
        width: contentWidth,
        height: contentHeight * 0.7,
        zIndex: 3,
      },
    },
    {
      id: 'pane-translation-badge',
      name: 'Badge traduction',
      type: 'translation-badge',
      visible: true,
      layout: {
        top: 100 - paddingBottomPct - 4,
        left: 100 - paddingRightPct - 12,
        width: 12,
        height: 4,
        zIndex: 4,
      },
    },
  ]

  if (theme.watermarkUrl) {
    panes.push({
      id: 'pane-watermark',
      name: 'Filigrane',
      type: 'watermark',
      visible: true,
      layout: {
        top: 88,
        left: 2,
        width: 12,
        height: 12,
        zIndex: 2,
      },
    })
  }

  return panes
}

export function ensureContentPanes(theme: ThemeConfig): ContentPane[] {
  if (theme.contentPanes && theme.contentPanes.length > 0) {
    return theme.contentPanes
  }
  return createDefaultContentPanes(theme)
}

export function createEmptyContentPane(type: ContentPaneType, index: number): ContentPane {
  const badgeBox = BADGE_CAPABLE_PANE_TYPES.includes(type)
    ? { ...verseContentBoxWithoutLayout(DEFAULT_REFERENCE_BOX), enabled: true }
    : undefined

  return {
    id: `pane-${Date.now()}-${index}`,
    name: CONTENT_PANE_TYPE_LABELS[type],
    type,
    visible: true,
    layout: {
      top: 10 + index * 8,
      left: 10,
      width: type === 'static-text' ? 28 : 22,
      height: 8,
      zIndex: 4 + index,
    },
    box: badgeBox,
    staticText: type === 'static-text' ? 'Texte personnalisé' : undefined,
    customHtml:
      type === 'custom-html'
        ? '<p>{{reference}}</p><p>{{text}}</p>'
        : undefined,
    verseSlot: type === 'reference' || type === 'verse-body' ? 'all' : undefined,
    customCss: '',
  }
}

export function activateContentPanesMode(theme: ThemeConfig): ThemeConfig {
  const existing = getOverlayContentPanes(theme.contentPanes)
  if (existing.length > 0) {
    return normalizeOverlayContentPanes(theme)
  }

  const layout = resolveVerseBlockLayout(theme, false)
  const paddingBottomPct = (layout.paddingBottom / 1080) * 100
  const paddingRightPct = (layout.paddingRight / 1920) * 100

  const panes: ContentPane[] = [
    {
      id: 'pane-translation-badge',
      name: 'Badge traduction',
      type: 'translation-badge',
      visible: theme.showTranslationBadge !== false,
      layout: {
        top: 100 - paddingBottomPct - 4,
        left: 100 - paddingRightPct - 18,
        width: 18,
        height: 6,
        zIndex: 4,
      },
    },
  ]

  if (theme.watermarkUrl) {
    panes.push({
      id: 'pane-watermark',
      name: 'Filigrane',
      type: 'watermark',
      visible: true,
      layout: {
        top: 88,
        left: 2,
        width: 12,
        height: 12,
        zIndex: 2,
      },
    })
  }

  return { ...theme, contentPanes: panes }
}

export function deactivateOverlayContentPanes(theme: ThemeConfig): ThemeConfig {
  return { ...theme, contentPanes: undefined }
}

export function usesElementsMode(theme: ThemeConfig): boolean {
  return usesOverlayContentPanes(theme)
}

export function buildOverlayCustomStyles(theme: ThemeConfig): string {
  const parts: string[] = []
  const rootSelector = '.verse-overlay-root'

  if (theme.customCss?.trim()) {
    parts.push(theme.customCss.trim())
  }

  const activeVariant = getActiveBackgroundVariant(theme)
  if (activeVariant.customCss?.trim()) {
    const variantClass = backgroundVariantCssClass(activeVariant.id)
    parts.push(
      scopeCss(activeVariant.customCss.trim(), `${rootSelector}.${variantClass}`),
    )
  }

  for (const pane of theme.contentPanes ?? []) {
    if (pane.customCss?.trim()) {
      parts.push(scopeCss(pane.customCss.trim(), `${rootSelector} .${paneClassName(pane.id)}`))
    }
  }

  return parts.join('\n\n')
}

function scopeCss(css: string, selector: string): string {
  return css
    .split('\n')
    .map((line) => {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('@') || trimmed.startsWith('/*')) return line
      if (trimmed.includes('{')) {
        return line.replace(/^([^{]+)/, (_, rawSelectors: string) => {
          return rawSelectors
            .split(',')
            .map((part: string) => `${selector} ${part.trim()}`)
            .join(', ')
        })
      }
      return `${selector} ${line}`
    })
    .join('\n')
}

export function usesCustomContentPanes(theme: ThemeConfig): boolean {
  return usesOverlayContentPanes(theme)
}

export function hexToRgba(hex: string, alpha: number): string {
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

export function resolveLowerThirdBarStyle(
  theme: ThemeConfig,
  compact: boolean,
): OverlayStyle | null {
  const layout = resolveVerseBlockLayout(theme, compact)
  if (!layout.showLowerBar) return null

  const barOpacity = theme.lowerThirdBarOpacity ?? 0.55
  const barColor = theme.lowerThirdBarColor ?? '#000000'

  return {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: compact ? '38%' : '34%',
    background: `linear-gradient(180deg, transparent 0%, ${hexToRgba(barColor, barOpacity * 0.15)} 35%, ${hexToRgba(barColor, barOpacity)} 100%)`,
    pointerEvents: 'none',
    zIndex: 1,
  }
}
