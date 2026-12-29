import { type ComponentProps, useMemo, type CSSProperties, type ReactNode } from 'react'
import type { SceneKind, DisplayState, ThemeConfig } from '@verse-cast/shared'
import {
  applyCardTheme,
  applyReferenceBoxFromContentPanes,
  backgroundVariantCssClass,
  buildOverlayCustomStyles,
  getActiveBackgroundVariant,
  getOverlayContentPanes,
  normalizeThemeConfig,
  displayVerseText,
  translationBadgeLabel,
  resolveLowerThirdBarStyle,
  resolvePaneRenderItems,
  resolveSortedContentPanes,
  resolveBodyTextStyle,
  resolveBackdrop,
  resolveContentTheme,
  resolveSceneTheme,
  songCreditsLine,
  fittedSize,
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
  buildCanvasValues,
  isElementShown,
  isMotionEnabled,
  joinsMotion,
  variablesIn,
  withoutBackground,
  type CanvasDesign,
  type ContentPane,
  type ResolvedPaneRenderItem,
  type VersePaneContext,
  type VerseContentBoxKind,
} from '@verse-cast/shared'
import { useContentScenes, useSceneFade, useTextFit } from './overlay-scenes.js'
import { BackdropLayer } from './BackdropLayer.js'
import { CanvasLayer, OverlayImage } from './CanvasLayer.js'
import { MotionCanvas } from './MotionCanvas.js'
import { useWelcomeDelay, type MotionEntrance } from './useCanvasMotion.js'
import { TimerOverlay } from './TimerOverlay.js'
import { WelcomeScreen } from './WelcomeScreen.js'
import { useVerseCrossfade, type VerseSnapshot } from './useVerseCrossfade.js'
import { useCanvasWebFonts, useThemeWebFont, useWebFonts } from './hooks/useThemeWebFont.js'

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
                fontSize: fittedSize(typography.referenceFontSize),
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
                ...resolveBodyTextStyle(theme, typography.verseFontSize, index),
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
              fontSize: fittedSize(typography.badgeFontSize),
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
  const fitRef = useTextFit(theme.autoFit !== false)

  return (
    <div
      style={resolveTransitionShellStyle(theme, opacity, animateIn, transitioning, stackIndex)}
    >
      <div ref={fitRef} className={verseContainerClassName()} style={containerStyle as CSSProperties}>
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
  const fitRef = useTextFit(theme.autoFit !== false)

  return (
    <div
      ref={fitRef}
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
  const referenceFitRef = useTextFit(theme.autoFit !== false)
  const bodyFitRef = useTextFit(theme.autoFit !== false)

  return (
    <div style={resolveTransitionShellStyle(theme, opacity, animateIn, transitioning, stackIndex)}>
      {primaryReference ? (
        <div ref={referenceFitRef} className={verseContentBoxClassName('reference')} style={refPanelStyle as CSSProperties}>
          <p
            style={{
              color: theme.referenceColor,
              fontSize: fittedSize(typography.referenceFontSize),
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

      <div ref={bodyFitRef} className={verseContentBoxClassName('verse-body')} style={bodyPanelStyle as CSSProperties}>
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
                ...resolveBodyTextStyle(theme, typography.verseFontSize, index),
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
  const fitRef = useTextFit(theme.autoFit !== false)
  const textShadow = resolveTextShadow(theme)
  const letterSpacing =
    theme.letterSpacing !== undefined && theme.letterSpacing !== null
      ? `${theme.letterSpacing}em`
      : undefined
  const referenceLetterSpacing = letterSpacing ?? '0.04em'
  const referenceFontWeight = Math.min(800, theme.fontWeight + 100)

  return (
    <div
      ref={fitRef}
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
          {verse.reference ? (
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
                    fontSize: fittedSize(typography.referenceFontSize),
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
          ) : null}
          {wrapVerseContentBox(
            theme,
            'verse-body',
            compact,
            <p
              style={{
                ...resolveBodyTextStyle(theme, typography.verseFontSize, index),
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

interface PaneItemProps {
  item: ResolvedPaneRenderItem
  theme: ThemeConfig
  compact: boolean
}

/** Un élément posé sur la scène : son texte rapetisse pour tenir dans son cadre. */
function PaneItem({ item, theme, compact }: PaneItemProps) {
  const fitRef = useTextFit(theme.autoFit !== false)
  const { content } = item
  if (content.kind === 'none') return null

  const fittedStyle = (style: ResolvedPaneRenderItem['style']): CSSProperties => {
    const next = { ...style }
    if (typeof next.fontSize === 'number') next.fontSize = fittedSize(next.fontSize)
    return next as CSSProperties
  }

  if (content.kind === 'image') {
    return (
      <div ref={fitRef} className={item.className} style={fittedStyle(item.style)}>
        <img src={content.src} alt="" style={content.imageStyle as CSSProperties} />
      </div>
    )
  }

  if (content.kind === 'html') {
    return (
      <div
        ref={fitRef}
        className={item.className}
        style={fittedStyle(item.style)}
        dangerouslySetInnerHTML={{ __html: content.html }}
      />
    )
  }

  return (
    <div
      ref={fitRef}
      className={item.className}
      style={item.textStyle ? (item.style as CSSProperties) : fittedStyle(item.style)}
    >
      {item.textStyle ? (
        <p style={fittedStyle(item.textStyle)}>{content.text}</p>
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
        resolvePaneRenderItems(pane, theme, context).map((item) => (
          <PaneItem key={item.key} item={item} theme={theme} compact={compact} />
        )),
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

/** Titre des versets et des chants masqué sans toucher à la clé du fondu. */
function withoutReference(snapshot: VerseSnapshot): VerseSnapshot {
  return { ...snapshot, verses: snapshot.verses.map((verse) => ({ ...verse, reference: '' })) }
}

/** Un média de service occupe l'écran seul : sa scène garde son propre fond noir. */
const isFullScreenMedia = (kind: SceneKind) => kind.startsWith('media:')

/** Deux couches indépendantes : le fond ou le média dessous, le texte dessus. */
export function VerseOverlay(received: VerseOverlayProps) {
  const { state: raw, forceTransparent = false } = received
  const ownTransparent = Boolean(raw.theme?.outputTransparent)
  // Une sortie transparente n'a un média que si l'opérateur l'a visée ; une adresse transparente
  // ouverte sur une sortie opaque garde, elle, sa transparence.
  const media = forceTransparent && !ownTransparent ? undefined : raw.media
  const props = useMemo(
    () => {
      const card = raw.mode === 'verse' ? raw.verses[0]?.card : undefined
      const bare = Boolean(raw.noBackground || media)
      if (!bare && !card?.media) return received
      return { ...received, state: { ...raw, theme: applyCardTheme(bare ? withoutBackground(raw.theme) : raw.theme, card) } }
    },
    [received, raw, media],
  )
  const { state, compact = false } = props
  const { kind, outgoing, entrance, durationMs, keyOf } = useContentScenes(state)
  const welcomeDelayMs = useWelcomeDelay(state)
  const transparent = forceTransparent || ownTransparent
  const backdrop = resolveBackdrop({ ...raw, media }, isFullScreenMedia(kind) ? 'verse' : kind, transparent)
  const fadeMs = Math.max(0, resolveContentTheme(raw.theme ?? {}, kind).transitionMs ?? 0)
  const size = compact ? { width: '100%', height: '100%' } : { width: '1920px', height: '1080px' }

  return (
    <div style={{ ...size, position: 'relative', overflow: 'hidden' }}>
      <BackdropLayer
        backdrop={backdrop}
        hidden={state.mode === 'black'}
        durationMs={{ media: raw.mediaTransition === 'cut' ? 0 : fadeMs, theme: raw.transition === 'cut' ? 0 : fadeMs }}
      />
      {outgoing ? (
        // Un média opaque recouvre l'ancienne scène : elle reste entière dessous, sans laisser voir le fond.
        <SceneLayer key={keyOf(outgoing.kind)} fade={isFullScreenMedia(kind) && !transparent ? 'none' : 'out'} durationMs={durationMs}>
          <OverlayScene {...props} state={outgoing.state} kind={outgoing.kind} />
        </SceneLayer>
      ) : null}
      <SceneLayer key={keyOf(kind)} fade={outgoing ? 'in' : 'none'} durationMs={durationMs}>
        <OverlayScene {...props} kind={kind} entrance={entrance} />
      </SceneLayer>
      <WelcomeScreen welcome={raw.welcome} instant={raw.mode === 'black' || raw.transition === 'cut'} delayMs={welcomeDelayMs} />
    </div>
  )
}

interface SceneLayerProps {
  fade: 'in' | 'out' | 'none'
  durationMs: number
  children: ReactNode
}

function SceneLayer({ fade, durationMs, children }: SceneLayerProps) {
  const ref = useSceneFade(fade, durationMs)
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
      {children}
    </div>
  )
}

interface OverlaySceneProps extends VerseOverlayProps {
  kind: SceneKind
  entrance?: MotionEntrance | null
}

function TimerLayer(props: ComponentProps<typeof TimerOverlay>) {
  const { look } = props.timer
  useWebFonts(look ? [look.timeFont, look.labelFont] : [])
  return <TimerOverlay {...props} />
}

function OverlayScene(props: OverlaySceneProps) {
  const { timer } = props.state
  return timer?.mode === 'board' ? <TimerLayer timer={timer} theme={props.state.theme} /> : <ContentScene {...props} />
}

function ContentScene(props: OverlaySceneProps) {
  const { state, kind, entrance = null } = props
  const theme = resolveSceneTheme(state, kind)
  const profile = state.motionProfile
  if (theme.canvas && profile && !isFullScreenMedia(kind) && (isMotionEnabled(theme.canvas, profile) || joinsMotion(state.theme, profile))) {
    return <MotionScene state={state} kind={kind} theme={theme} design={theme.canvas} profile={profile} entrance={entrance} transparent={Boolean(props.forceTransparent || theme.outputTransparent)} />
  }
  return theme.canvas ? <CanvasScene {...props} theme={theme} design={theme.canvas} /> : <ClassicScene {...props} />
}

interface MotionSceneProps extends ComponentProps<typeof MotionCanvas> {
  transparent: boolean
}

/** Chaque objet entre et sort de lui-même ; un verset suivant ne change que le texte. */
function MotionScene({ transparent, ...props }: MotionSceneProps) {
  const { state, theme, design } = props
  useCanvasWebFonts(design)
  const values = buildCanvasValues(state, { minuteur: '00:00' })
  const ownTimer = !state.off && design.elements.some((element) => element.text && variablesIn(element.text.content).includes('minuteur') && isElementShown(element, state, values, design.longFrom))
  return (
    <div className="verse-overlay-root" style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      {state.mode === 'black' && !transparent ? <div style={{ position: 'absolute', inset: 0, background: '#000' }} /> : null}
      <MotionCanvas {...props} />
      {state.timer && state.mode !== 'black' && !ownTimer ? <TimerLayer timer={state.timer} theme={theme} /> : null}
    </div>
  )
}

function CanvasScene({ state, kind, theme, design, forceTransparent = false }: OverlaySceneProps & { theme: ThemeConfig; design: CanvasDesign }) {
  useCanvasWebFonts(design)
  const durationMs = state.transition === 'cut' ? 0 : theme.transitionMs
  const { hidden, active, incoming, incomingOpacity } = useVerseCrossfade(state, durationMs)
  const transparent = forceTransparent || Boolean(theme.outputTransparent)
  const around = { next: state.next, publicBlack: state.publicBlack, stageName: state.stageName, serviceName: state.serviceName }
  const nothing = { mode: state.mode, verses: [], layout: 'single' as const, ...around }
  const current = hidden ? nothing : { mode: 'verse' as const, verses: active.verses, layout: active.layout, ...around }
  const drawn = state.off ? { ...design, elements: [] } : design
  // Un canevas qui montre déjà le minuteur n'a pas besoin de celui de la sortie.
  const values = buildCanvasValues(current, { minuteur: '00:00' })
  const ownTimer = drawn.elements.some(
    (element) => element.text && variablesIn(element.text.content).includes('minuteur') && isElementShown(element, current, values, design.longFrom),
  )

  return (
    <div className="verse-overlay-root" style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      {state.mode === 'black' ? (
        transparent ? null : <div style={{ position: 'absolute', inset: 0, background: '#000' }} />
      ) : (
        <CanvasLayer
          design={drawn}
          active={current}
          incoming={!hidden && incoming ? { mode: 'verse', verses: incoming.verses, layout: incoming.layout, ...around } : null}
          incomingOpacity={incomingOpacity}
          transition={{ type: theme.transitionType ?? 'fade', durationMs }}
          transparent={transparent || !isFullScreenMedia(kind)}
          clock={state.clock}
          overlay={state.overlay}
        />
      )}
      {state.timer && state.mode !== 'black' && !ownTimer ? <TimerLayer timer={state.timer} theme={theme} /> : null}
    </div>
  )
}

function ClassicScene({ state, kind, compact = false }: OverlaySceneProps) {
  const normalized = normalizeThemeConfig(resolveContentTheme(state.theme ?? {}, kind))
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
  const { hidden, active: activeVerses, incoming: incomingVerses, incomingOpacity, isTransitioning } = useVerseCrossfade(
    state,
    state.transition === 'cut' ? 0 : theme.transitionMs,
  )
  const showReference = theme.showReference !== false
  const active = showReference ? activeVerses : withoutReference(activeVerses)
  const incoming = incomingVerses && !showReference ? withoutReference(incomingVerses) : incomingVerses
  const activeOpacity = incoming ? 1 - incomingOpacity : 1
  const layout = resolveVerseBlockLayout(theme, compact)
  const badgeSnapshot = incoming ?? active
  const credits = hidden ? null : songCreditsLine(badgeSnapshot, theme)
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

  return (
    <div
      className={`verse-overlay-root ${variantClass}`}
      style={{
        width: compact ? '100%' : '1920px',
        height: compact ? '100%' : '1080px',
        maxWidth: compact ? '100%' : '1920px',
        maxHeight: compact ? '100%' : '1080px',
        background: isBlack ? '#000000' : 'transparent',
        color: theme.textColor,
        fontFamily,
        position: 'relative',
        overflow: 'hidden',
        textAlign,
      }}
    >
      {customStyles ? <style>{customStyles}</style> : null}

      {state.overlay && !isBlack ? <OverlayImage overlay={state.overlay} /> : null}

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

      {credits ? (
        <p
          style={{
            position: 'absolute',
            left: compact ? 20 : 80,
            right: compact ? 20 : 80,
            bottom: compact ? 7 : 28,
            zIndex: 2,
            margin: 0,
            fontSize: (theme.songCredits?.size ?? 20) * (compact ? 0.5 : 1),
            fontWeight: 500,
            lineHeight: 1.3,
            opacity: 0.75,
            textAlign: theme.songCredits?.align ?? 'center',
            textShadow,
          }}
        >
          {credits}
        </p>
      ) : null}

      {state.timer && !isBlack ? (
        <TimerLayer timer={state.timer} theme={theme} />
      ) : null}
    </div>
  )
}
