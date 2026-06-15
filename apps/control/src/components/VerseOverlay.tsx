import type { CSSProperties, ReactNode } from 'react'
import type { DisplayState, ThemeConfig } from '@verse-cast/shared'
import {
  applyReferenceBoxFromContentPanes,
  backgroundVariantCssClass,
  buildOverlayCustomStyles,
  getActiveBackgroundVariant,
  getOverlayContentPanes,
  normalizeThemeConfig,
  normalizeVerseText,
  resolveLowerThirdBarStyle,
  resolveOverlayBackground,
  resolveOverlayBackgroundImage,
  resolveOverlayBackgroundOpacity,
  resolveOverlayBackgroundSize,
  resolvePaneRenderItems,
  resolveSortedContentPanes,
  resolveTextShadow,
  resolveThemeForRender,
  resolveVerseBlockLayout,
  resolveVerseInitialTransform,
  resolveVerseTransition,
  resolveVerseTypography,
  resolveVerseVisibleTransform,
  resolveVerseContentBoxStyle,
  resolveVerseContentBoxPanelStyle,
  verseContentBoxClassName,
  usesVerseContentBoxLayout,
  type ContentPane,
  type VersePaneContext,
  type VerseContentBoxKind,
} from '@verse-cast/shared'
import { useVerseCrossfade, type VerseSnapshot } from '../hooks/useVerseCrossfade'
import { useThemeWebFont } from '../hooks/useThemeWebFont'

interface VerseOverlayProps {
  state: DisplayState
  compact?: boolean
  forceTransparent?: boolean
}

interface LegacyVerseTextLayerProps {
  snapshot: VerseSnapshot
  theme: ThemeConfig
  compact: boolean
  layout: ReturnType<typeof resolveVerseBlockLayout>
  opacity: number
  animateIn: boolean
}

function wrapVerseContentBox(
  theme: ThemeConfig,
  kind: VerseContentBoxKind,
  compact: boolean,
  children: ReactNode,
) {
  const box = kind === 'reference' ? theme.referenceBox : theme.verseBodyBox
  const boxStyle = resolveVerseContentBoxStyle(box, compact, kind)
  if (!boxStyle) return children
  return (
    <div className={verseContentBoxClassName(kind)} style={boxStyle as CSSProperties}>
      {children}
    </div>
  )
}

function VerseBoxLayoutLayer({
  snapshot,
  theme,
  compact,
  opacity,
  animateIn,
}: LegacyVerseTextLayerProps) {
  const isDual = snapshot.layout === 'dual' && snapshot.verses.length >= 2
  const typography = resolveVerseTypography(theme, { compact, dual: isDual })
  const textShadow = resolveTextShadow(theme)
  const textAlign = theme.textAlign ?? 'left'
  const letterSpacing =
    theme.letterSpacing !== undefined && theme.letterSpacing !== null
      ? `${theme.letterSpacing}em`
      : undefined
  const referenceLetterSpacing = letterSpacing ?? '0.04em'
  const referenceFontWeight = Math.min(800, theme.fontWeight + 100)
  const entering = animateIn && opacity < 1
  const transform = entering
    ? resolveVerseInitialTransform(theme)
    : resolveVerseVisibleTransform()
  const refPanelStyle = resolveVerseContentBoxPanelStyle(
    theme.referenceBox,
    compact,
    'reference',
    textAlign,
  )
  const bodyPanelStyle = resolveVerseContentBoxPanelStyle(
    theme.verseBodyBox,
    compact,
    'verse-body',
    textAlign,
  )
  const primaryReference = snapshot.verses[0]?.reference ?? ''

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        opacity,
        transform,
        transition: animateIn ? resolveVerseTransition(theme) : undefined,
        pointerEvents: 'none',
      }}
    >
      {primaryReference ? (
        <div className={verseContentBoxClassName('reference')} style={refPanelStyle as CSSProperties}>
          <p
            style={{
              color: theme.referenceColor,
              fontSize: typography.referenceFontSize,
              fontWeight: referenceFontWeight,
              letterSpacing: referenceLetterSpacing,
              margin: 0,
              textShadow,
              textAlign,
              width: 'auto',
              maxWidth: '100%',
              whiteSpace: 'nowrap',
            }}
          >
            {primaryReference}
          </p>
        </div>
      ) : null}

      <div className={verseContentBoxClassName('verse-body')} style={bodyPanelStyle as CSSProperties}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: isDual ? (compact ? 10 : 28) : 0,
            width: 'auto',
            maxWidth: '100%',
          }}
        >
          {snapshot.verses.map((verse, index) => (
            <p
              key={`${snapshot.key}-body-${verse.translationCode}-${index}`}
              style={{
                fontSize: typography.verseFontSize,
                fontWeight: theme.fontWeight,
                lineHeight: theme.lineHeight,
                textShadow,
                letterSpacing,
                margin: 0,
                textAlign,
                width: 'auto',
                maxWidth: '100%',
                paddingBottom: isDual && index === 0 ? (compact ? 8 : 16) : 0,
                borderBottom:
                  isDual && index === 0 ? '1px solid rgba(255,255,255,0.12)' : undefined,
              }}
            >
              {normalizeVerseText(verse.text)}
            </p>
          ))}
        </div>
      </div>
    </div>
  )
}

function LegacyVerseTextLayer({
  snapshot,
  theme,
  compact,
  layout,
  opacity,
  animateIn,
}: LegacyVerseTextLayerProps) {
  const isDual = snapshot.layout === 'dual' && snapshot.verses.length >= 2
  const typography = resolveVerseTypography(theme, { compact, dual: isDual })
  const textShadow = resolveTextShadow(theme)
  const letterSpacing =
    theme.letterSpacing !== undefined && theme.letterSpacing !== null
      ? `${theme.letterSpacing}em`
      : undefined
  const referenceLetterSpacing = letterSpacing ?? '0.04em'
  const referenceFontWeight = Math.min(800, theme.fontWeight + 100)
  const entering = animateIn && opacity < 1
  const transform = entering
    ? resolveVerseInitialTransform(theme)
    : resolveVerseVisibleTransform()

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: layout.justifyContent,
        alignItems: layout.alignItems,
        gap: isDual ? (compact ? 12 : 40) : 0,
        opacity,
        transform,
        transition: animateIn ? resolveVerseTransition(theme) : undefined,
        pointerEvents: 'none',
      }}
    >
      {snapshot.verses.map((verse, index) => (
        <div
          key={`${snapshot.key}-${verse.translationCode}-${index}`}
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: `${layout.maxWidthPercent}%`,
            paddingBottom: isDual && index === 0 ? (compact ? 8 : 24) : 0,
            borderBottom:
              isDual && index === 0 ? '1px solid rgba(255,255,255,0.12)' : undefined,
          }}
        >
          <div
            style={{
              marginBottom: compact ? 6 : 20,
              width: '100%',
              display: 'flex',
              justifyContent:
                theme.textAlign === 'left'
                  ? 'flex-start'
                  : theme.textAlign === 'right'
                    ? 'flex-end'
                    : 'center',
            }}
          >
            {wrapVerseContentBox(
              theme,
              'reference',
              compact,
              <p
                style={{
                  color: theme.referenceColor,
                  fontSize: typography.referenceFontSize,
                  fontWeight: referenceFontWeight,
                  letterSpacing: referenceLetterSpacing,
                  margin: 0,
                  textShadow,
                }}
              >
                {verse.reference}
              </p>,
            )}
          </div>
          {wrapVerseContentBox(
            theme,
            'verse-body',
            compact,
            <p
              style={{
                fontSize: typography.verseFontSize,
                fontWeight: theme.fontWeight,
                lineHeight: theme.lineHeight,
                textShadow,
                letterSpacing,
                margin: 0,
              }}
            >
              {normalizeVerseText(verse.text)}
            </p>,
          )}
        </div>
      ))}
    </div>
  )
}

interface PaneLayerProps {
  snapshot: VerseSnapshot
  theme: ThemeConfig
  compact: boolean
  opacity: number
  animateIn: boolean
  overlayPanes: ContentPane[]
}

function PaneLayer({ snapshot, theme, compact, opacity, animateIn, overlayPanes }: PaneLayerProps) {
  const isDual = snapshot.layout === 'dual' && snapshot.verses.length >= 2
  const context: VersePaneContext = {
    verses: snapshot.verses,
    layout: snapshot.layout,
    isDual,
    compact,
  }
  const entering = animateIn && opacity < 1
  const transform = entering
    ? resolveVerseInitialTransform(theme)
    : resolveVerseVisibleTransform()
  const panes = resolveSortedContentPanes(overlayPanes)

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        opacity,
        transform,
        transition: animateIn ? resolveVerseTransition(theme) : undefined,
        pointerEvents: 'none',
      }}
    >
      {panes.flatMap((pane) =>
        resolvePaneRenderItems(pane, theme, context).map((item) => {
          const { content } = item
          if (content.kind === 'none') return null

          if (content.kind === 'image') {
            return (
              <div key={item.key} className={item.className} style={item.style as CSSProperties}>
                <img src={content.src} alt="" style={content.imageStyle as CSSProperties} />
              </div>
            )
          }

          if (content.kind === 'html') {
            return (
              <div
                key={item.key}
                className={item.className}
                style={item.style as CSSProperties}
                dangerouslySetInnerHTML={{ __html: content.html }}
              />
            )
          }

          return (
            <div key={item.key} className={item.className} style={item.style as CSSProperties}>
              {item.textStyle ? (
                <p style={item.textStyle as CSSProperties}>{content.text}</p>
              ) : item.pane.type === 'reference' ? (
                wrapVerseContentBox(
                  theme,
                  'reference',
                  compact,
                  <p style={{ margin: 0, width: 'auto', maxWidth: '100%', whiteSpace: 'nowrap' }}>
                    {content.text}
                  </p>,
                )
              ) : item.pane.type === 'verse-body' ? (
                wrapVerseContentBox(
                  theme,
                  'verse-body',
                  compact,
                  <p style={{ margin: 0, width: 'auto', maxWidth: '100%' }}>{content.text}</p>,
                )
              ) : (
                <p style={{ margin: 0, width: '100%' }}>{content.text}</p>
              )}
            </div>
          )
        }),
      )}
    </div>
  )
}

function renderTextLayer(
  props: LegacyVerseTextLayerProps & { normalized: ThemeConfig },
) {
  if (usesVerseContentBoxLayout(props.normalized)) {
    return <VerseBoxLayoutLayer {...props} theme={props.normalized} />
  }
  return <LegacyVerseTextLayer {...props} />
}

export function VerseOverlay({ state, compact = false, forceTransparent = false }: VerseOverlayProps) {
  const normalized = normalizeThemeConfig(state.theme ?? {})
  const baseTheme: ThemeConfig = resolveThemeForRender(normalized)
  const theme = applyReferenceBoxFromContentPanes(baseTheme)
  useThemeWebFont(normalized)
  const overlayPanes = getOverlayContentPanes(normalized.contentPanes)
  const useOverlayPanes = overlayPanes.length > 0
  const useBoxLayout = usesVerseContentBoxLayout(normalized)
  const activeVariant = getActiveBackgroundVariant(normalized)
  const variantClass = backgroundVariantCssClass(activeVariant.id)
  const customStyles = buildOverlayCustomStyles(normalized)

  const isBlack = state.mode === 'black'
  const isEmpty = state.mode === 'empty' || state.verses.length === 0
  const { hidden, active, incoming, incomingOpacity } = useVerseCrossfade(state, theme.transitionMs)
  const layout = resolveVerseBlockLayout(theme, compact)
  const badgeSnapshot = incoming ?? active
  const textAlign = theme.textAlign ?? 'center'
  const fontFamily = theme.fontFamily
  const textShadow = resolveTextShadow(theme)
  const showBadge = theme.showTranslationBadge !== false
  const hasOverlayTranslationBadge = overlayPanes.some(
    (pane) => pane.type === 'translation-badge' && pane.visible,
  )
  const badgeTypography = resolveVerseTypography(theme, {
    compact,
    dual: badgeSnapshot.layout === 'dual' && badgeSnapshot.verses.length >= 2,
  })
  const lowerThirdBarStyle = resolveLowerThirdBarStyle(theme, compact)

  const backgroundImage = resolveOverlayBackgroundImage(theme, isBlack, forceTransparent)
  const backgroundSize = resolveOverlayBackgroundSize(theme, isBlack, forceTransparent)
  const backgroundOpacity = resolveOverlayBackgroundOpacity(theme, isBlack, forceTransparent)

  return (
    <div
      className={`verse-overlay-root ${variantClass}`}
      style={{
        width: compact ? '100%' : '1920px',
        height: compact ? '100%' : '1080px',
        maxWidth: compact ? '100%' : '1920px',
        maxHeight: compact ? '100%' : '1080px',
        background: resolveOverlayBackground(theme, isBlack, forceTransparent),
        color: theme.textColor,
        fontFamily,
        position: 'relative',
        overflow: 'hidden',
        textAlign,
      }}
    >
      {customStyles ? <style>{customStyles}</style> : null}

      {backgroundImage ? (
        <div
          aria-hidden
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage,
            backgroundSize,
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
            opacity: backgroundOpacity,
            pointerEvents: 'none',
            zIndex: 0,
          }}
        />
      ) : null}

      {!hidden && lowerThirdBarStyle ? (
        <div aria-hidden="true" style={lowerThirdBarStyle as CSSProperties} />
      ) : null}

      {!useBoxLayout && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 1,
            display: 'flex',
            flexDirection: 'column',
            paddingTop: layout.paddingTop,
            paddingRight: layout.paddingRight,
            paddingBottom: layout.paddingBottom,
            paddingLeft: layout.paddingLeft,
            textAlign,
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              position: 'relative',
              zIndex: 1,
              flex: '1 1 0',
              width: '100%',
              minHeight: 0,
            }}
          >
            {!hidden && (
              <>
                {renderTextLayer({
                  snapshot: active,
                  theme,
                  normalized,
                  compact,
                  layout,
                  opacity: 1,
                  animateIn: false,
                })}
                {incoming
                  ? renderTextLayer({
                      snapshot: incoming,
                      theme,
                      normalized,
                      compact,
                      layout,
                      opacity: incomingOpacity,
                      animateIn: true,
                    })
                  : null}
              </>
            )}
          </div>
        </div>
      )}

      {useBoxLayout && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 1,
            pointerEvents: 'none',
          }}
        >
          {!hidden && (
            <>
              {renderTextLayer({
                snapshot: active,
                theme,
                normalized,
                compact,
                layout,
                opacity: 1,
                animateIn: false,
              })}
              {incoming
                ? renderTextLayer({
                    snapshot: incoming,
                    theme,
                    normalized,
                    compact,
                    layout,
                    opacity: incomingOpacity,
                    animateIn: true,
                  })
                : null}
            </>
          )}
        </div>
      )}

      {useOverlayPanes && !hidden && (
        <>
          <PaneLayer
            snapshot={active}
            theme={theme}
            compact={compact}
            opacity={1}
            animateIn={false}
            overlayPanes={overlayPanes}
          />
          {incoming ? (
            <PaneLayer
              snapshot={incoming}
              theme={theme}
              compact={compact}
              opacity={incomingOpacity}
              animateIn
              overlayPanes={overlayPanes}
            />
          ) : null}
        </>
      )}

      {!hasOverlayTranslationBadge && !hidden && showBadge && badgeSnapshot.verses.length > 0 && (
        <div
          style={{
            position: 'absolute',
            right: compact ? 12 : 40,
            bottom: compact ? 10 : 32,
            fontSize: badgeTypography.badgeFontSize,
            letterSpacing: '0.14em',
            fontWeight: 700,
            opacity: (incoming ? incomingOpacity : 1) * 0.7,
            textTransform: 'uppercase',
            textShadow,
            transition: resolveVerseTransition(theme),
            zIndex: 2,
          }}
        >
          {badgeSnapshot.verses.map((verse) => verse.translationCode).join(' · ')}
        </div>
      )}

      {isEmpty && !isBlack && !forceTransparent && !theme.outputTransparent && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            gap: compact ? 6 : 16,
            opacity: 0.35,
            pointerEvents: 'none',
            textAlign: 'center',
            zIndex: 5,
          }}
        >
          <p
            style={{
              fontSize: badgeTypography.placeholderTitleFontSize,
              fontWeight: 600,
              letterSpacing: '0.08em',
              color: theme.referenceColor,
            }}
          >
            VerseCast NDI
          </p>
          <p style={{ fontSize: badgeTypography.placeholderBodyFontSize, color: theme.textColor }}>
            En attente d'un verset
          </p>
        </div>
      )}
    </div>
  )
}
