import { useState, type CSSProperties, type ReactNode } from 'react'
import type { DisplayState, ThemeConfig } from '@verse-cast/shared'
import {
  applyReferenceBoxFromContentPanes,
  backgroundVariantCssClass,
  buildOverlayCustomStyles,
  getActiveBackgroundVariant,
  getOverlayContentPanes,
  normalizeThemeConfig,
  displayVerseText,
  translationBadgeLabel,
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
  resolveVerseLayerMotion,
  resolveVerseTransition,
  resolveVerseTypography,
  resolveVerseContentBoxStyle,
  resolveVerseContentBoxPanelStyle,
  resolveVerseContainerPanelStyle,
  resolveVerseContainerInlineStyle,
  getVerseContainerContents,
  verseContentBoxClassName,
  verseContainerClassName,
  usesVerseContentBoxLayout,
  usesVerseContainerFreeLayout,
  isVerseContainerEnabled,
  type ContentPane,
  type VersePaneContext,
  type VerseContentBoxKind,
} from '@verse-cast/shared'
import { TimerOverlay } from './TimerOverlay.js'
import { useVerseCrossfade, type VerseSnapshot } from './useVerseCrossfade.js'
import { useThemeWebFont } from './hooks/useThemeWebFont.js'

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
  transitioning: boolean
  stackIndex: number
}

function wrapVerseContentBox(
  theme: ThemeConfig,
  kind: VerseContentBoxKind,
  compact: boolean,
  children: ReactNode,
) {
  if (kind === 'verse-body' && isVerseContainerEnabled(theme)) {
    return children
  }
  const box = kind === 'reference' ? theme.referenceBox : theme.verseBodyBox
  const boxStyle = resolveVerseContentBoxStyle(box, compact, kind)
  if (!boxStyle) return children
  return (
    <div className={verseContentBoxClassName(kind)} style={boxStyle as CSSProperties}>
      {children}
    </div>
  )
}

interface VerseContentPartsProps {
  snapshot: VerseSnapshot
  theme: ThemeConfig
  compact: boolean
  container?: ThemeConfig['verseContainer']
}

function VerseContentParts({ snapshot, theme, compact, container }: VerseContentPartsProps) {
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
  const contents = getVerseContainerContents(container)
  const includeReference = !container?.enabled || contents.includes('reference')
  const includeBody = !container?.enabled || contents.includes('verse-body')
  const includeBadge = Boolean(container?.enabled && contents.includes('translation-badge'))
  const primaryReference = snapshot.verses[0]?.reference ?? ''
  const alignSelf =
    textAlign === 'center' ? 'center' : textAlign === 'right' ? 'flex-end' : 'flex-start'

  return (
    <>
      {includeReference && primaryReference ? (
        <div
          style={{
            width: '100%',
            display: 'flex',
            justifyContent: alignSelf,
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
                textAlign,
                width: 'auto',
                maxWidth: '100%',
                whiteSpace: 'nowrap',
              }}
            >
              {primaryReference}
            </p>,
          )}
        </div>
      ) : null}

      {includeBody ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: isDual ? (compact ? 10 : 28) : 0,
            width: '100%',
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
                whiteSpace: 'pre-line',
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
              {displayVerseText(verse)}
            </p>
          ))}
        </div>
      ) : null}

      {includeBadge && translationBadgeLabel(snapshot.verses) ? (
        <div
          style={{
            width: '100%',
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <span
            style={{
              fontSize: typography.badgeFontSize,
              letterSpacing: '0.14em',
              fontWeight: 700,
              opacity: 0.7,
              textTransform: 'uppercase',
              textShadow,
            }}
          >
            {translationBadgeLabel(snapshot.verses)}
          </span>
        </div>
      ) : null}
    </>
  )
}

function resolveTransitionShellStyle(
  theme: ThemeConfig,
  opacity: number,
  animateIn: boolean,
  transitioning: boolean,
  stackIndex: number,
  extra?: CSSProperties,
): CSSProperties {
  const motion = resolveVerseLayerMotion(theme, opacity, { incoming: animateIn, transitioning })
  return {
    position: 'absolute',
    inset: 0,
    pointerEvents: 'none',
    zIndex: stackIndex,
    opacity: motion.opacity,
    transform: motion.transform,
    transition: motion.transition,
    ...extra,
  }
}

function VerseContainerFreeLayoutLayer({
  snapshot,
  theme,
  compact,
  opacity,
  animateIn,
  transitioning,
  stackIndex,
}: LegacyVerseTextLayerProps) {
  const textAlign = theme.textAlign ?? 'left'
  const containerStyle = resolveVerseContainerPanelStyle(theme.verseContainer, compact, textAlign)

  return (
    <div
      style={resolveTransitionShellStyle(theme, opacity, animateIn, transitioning, stackIndex)}
    >
      <div className={verseContainerClassName()} style={containerStyle as CSSProperties}>
        <VerseContentParts snapshot={snapshot} theme={theme} compact={compact} container={theme.verseContainer} />
      </div>
    </div>
  )
}

function VerseContainerPlacementLayer({
  snapshot,
  theme,
  compact,
  layout,
  opacity,
  animateIn,
  transitioning,
  stackIndex,
}: LegacyVerseTextLayerProps) {
  const isDual = snapshot.layout === 'dual' && snapshot.verses.length >= 2
  const containerStyle = resolveVerseContainerInlineStyle(theme.verseContainer, compact)

  return (
    <div
      style={resolveTransitionShellStyle(theme, opacity, animateIn, transitioning, stackIndex, {
        display: 'flex',
        flexDirection: 'column',
        justifyContent: layout.justifyContent,
        alignItems: layout.alignItems,
        gap: isDual ? (compact ? 12 : 40) : 0,
      })}
    >
      <div
        className={verseContainerClassName()}
        style={{
          ...(containerStyle as CSSProperties),
          maxWidth: `${layout.maxWidthPercent}%`,
        }}
      >
        <VerseContentParts snapshot={snapshot} theme={theme} compact={compact} container={theme.verseContainer} />
      </div>
    </div>
  )
}

function VerseBoxLayoutLayer({
  snapshot,
  theme,
  compact,
  opacity,
  animateIn,
  transitioning,
  stackIndex,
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
    <div style={resolveTransitionShellStyle(theme, opacity, animateIn, transitioning, stackIndex)}>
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
                whiteSpace: 'pre-line',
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
              {displayVerseText(verse)}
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
  transitioning,
  stackIndex,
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

  return (
    <div
      style={resolveTransitionShellStyle(theme, opacity, animateIn, transitioning, stackIndex, {
        display: 'flex',
        flexDirection: 'column',
        justifyContent: layout.justifyContent,
        alignItems: layout.alignItems,
        gap: isDual ? (compact ? 12 : 40) : 0,
      })}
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
            {verse.reference && wrapVerseContentBox(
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
                whiteSpace: 'pre-line',
                textShadow,
                letterSpacing,
                margin: 0,
              }}
            >
              {displayVerseText(verse)}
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
  transitioning: boolean
  stackIndex: number
  overlayPanes: ContentPane[]
}

function PaneLayer({
  snapshot,
  theme,
  compact,
  opacity,
  animateIn,
  transitioning,
  stackIndex,
  overlayPanes,
}: PaneLayerProps) {
  const isDual = snapshot.layout === 'dual' && snapshot.verses.length >= 2
  const context: VersePaneContext = {
    verses: snapshot.verses,
    layout: snapshot.layout,
    isDual,
    compact,
  }
  const panes = resolveSortedContentPanes(overlayPanes)

  return (
    <div style={resolveTransitionShellStyle(theme, opacity, animateIn, transitioning, stackIndex)}>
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
  if (usesVerseContainerFreeLayout(props.normalized)) {
    return <VerseContainerFreeLayoutLayer {...props} theme={props.normalized} />
  }
  if (usesVerseContentBoxLayout(props.normalized)) {
    return <VerseBoxLayoutLayer {...props} theme={props.normalized} />
  }
  if (isVerseContainerEnabled(props.normalized)) {
    return <VerseContainerPlacementLayer {...props} theme={props.normalized} />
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
  const useBoxLayout =
    usesVerseContentBoxLayout(normalized) || usesVerseContainerFreeLayout(normalized)
  const containerIncludesBadge =
    isVerseContainerEnabled(normalized) &&
    getVerseContainerContents(normalized.verseContainer).includes('translation-badge')
  const activeVariant = getActiveBackgroundVariant(normalized)
  const variantClass = backgroundVariantCssClass(activeVariant.id)
  const customStyles = buildOverlayCustomStyles(normalized)

  const isBlack = state.mode === 'black'
  const isEmpty = state.mode === 'empty' || state.verses.length === 0
  const { hidden, active, incoming, incomingOpacity, isTransitioning } = useVerseCrossfade(
    state,
    state.transition === 'cut' ? 0 : theme.transitionMs,
  )
  const activeOpacity = incoming ? 1 - incomingOpacity : 1
  const [timerVisible, setTimerVisible] = useState(false)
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
          className="vc-overlay-background-image"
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
                  opacity: activeOpacity,
                  animateIn: false,
                  transitioning: isTransitioning,
                  stackIndex: 1,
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
                      transitioning: isTransitioning,
                      stackIndex: 2,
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
                opacity: activeOpacity,
                animateIn: false,
                transitioning: isTransitioning,
                stackIndex: 1,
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
                    transitioning: isTransitioning,
                    stackIndex: 2,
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
            opacity={activeOpacity}
            animateIn={false}
            transitioning={isTransitioning}
            stackIndex={1}
            overlayPanes={overlayPanes}
          />
          {incoming ? (
            <PaneLayer
              snapshot={incoming}
              theme={theme}
              compact={compact}
              opacity={incomingOpacity}
              animateIn
              transitioning={isTransitioning}
              stackIndex={2}
              overlayPanes={overlayPanes}
            />
          ) : null}
        </>
      )}

      {!hasOverlayTranslationBadge &&
        !containerIncludesBadge &&
        !hidden &&
        showBadge &&
        translationBadgeLabel(badgeSnapshot.verses) && (
        <div
          style={{
            position: 'absolute',
            right: compact ? 12 : 40,
            bottom: compact ? 10 : 32,
            fontSize: badgeTypography.badgeFontSize,
            letterSpacing: '0.14em',
            fontWeight: 700,
            opacity: (incoming ? incomingOpacity : 1) * 0.7,
            transform: isTransitioning
              ? resolveVerseLayerMotion(theme, incoming ? incomingOpacity : 1, {
                  incoming: Boolean(incoming),
                  transitioning: isTransitioning,
                }).transform
              : undefined,
            textTransform: 'uppercase',
            textShadow,
            transition: resolveVerseTransition(theme),
            zIndex: 2,
          }}
        >
          {translationBadgeLabel(badgeSnapshot.verses)}
        </div>
      )}

      {state.timer && !isBlack ? (
        <TimerOverlay timer={state.timer} theme={theme} onVisibleChange={setTimerVisible} />
      ) : null}

      {isEmpty && !timerVisible && !isBlack && !forceTransparent && !theme.outputTransparent && (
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
