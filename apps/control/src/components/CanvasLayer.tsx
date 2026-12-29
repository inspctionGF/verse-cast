import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  buildCanvasValues,
  buildTextOutline,
  CANVAS_POLYGONS,
  canvasIsTicking,
  DEFAULT_TIMER_LOOK,
  edgeFadeCss,
  findTextFit,
  hasImageBlur,
  hexToRgba,
  imageAdjustCss,
  isElementShown,
  matchElements,
  isVideoUrl,
  readTimer,
  renderCanvasText,
  resolveCanvasTextZones,
  verseCastAssetUrl,
  type CanvasDesign,
  type CanvasElement,
  type CanvasFill,
  type CanvasFollow,
  type CanvasShadow,
  type CanvasText,
  type CanvasTextZone,
  type CanvasValues,
  type DisplayState,
  type ScreenOverlay,
} from '@verse-cast/shared'
import { BlurredMedia } from './BlurredMedia'
import { alignToClock, watchVideo } from './shared-video'

/** Copie identique dans apps/control et apps/renderer. */

type Shown = Pick<DisplayState, 'mode' | 'verses' | 'layout' | 'next' | 'publicBlack' | 'stageName' | 'serviceName'>

const HOUR = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
const DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const WEEKDAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' })
const SHORT_DAY = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** Heure et minuteur. Le public voit 00:00, jamais le dépassement. */
export function useLiveValues(design: CanvasDesign, clock: DisplayState['clock']) {
  const ticking = canvasIsTicking(design)
  const [now, setNow] = useState(() => Date.now())
  const [offset, setOffset] = useState(() => (clock ? clock.serverNow - Date.now() : 0))
  useEffect(() => {
    if (clock) setOffset(clock.serverNow - Date.now())
  }, [clock])
  useEffect(() => {
    if (!ticking) return
    const interval = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(interval)
  }, [ticking])

  const heure = HOUR.format(now)
  const date = DAY.format(now)
  const jour = WEEKDAY.format(now)
  const dateCourte = SHORT_DAY.format(now)
  const minuteur = clock ? readTimer(clock.run, now + offset, clock.look ?? DEFAULT_TIMER_LOOK).text : ''
  const minuteurNom = clock?.run.label ?? ''
  return useMemo(() => ({ heure, date, jour, date_courte: dateCourte, minuteur, minuteur_nom: minuteurNom }), [heure, date, jour, dateCourte, minuteur, minuteurNom])
}

const shadowCss = ({ x, y, blur, color, opacity }: CanvasShadow) => `${x}px ${y}px ${blur}px ${hexToRgba(color, opacity)}`

const THUMBNAIL_SCALE = 0.15
const THUMBNAIL_MS = 500
const CHECK_MS = 1500
const MAX_PREVIEW_WIDTH = 1280

/** Les moniteurs de la régie partagent une seule lecture par vidéo ; une sortie garde la sienne, plus fluide. */
export const PreviewVideoContext = createContext<'output' | 'shared' | 'still'>('output')

interface LoopVideoProps {
  url: string
  style?: CSSProperties
  /** Première image prête, ou fichier illisible : inutile d'attendre davantage. */
  onReady?: () => void
}

/** Vidéo muette en boucle, calée sur l'horloge pour rester la même d'un écran à l'autre. */
export function LoopVideo(props: LoopVideoProps) {
  const mode = useContext(PreviewVideoContext)
  if (mode === 'still') return <StillVideo {...props} />
  return mode === 'shared' ? <SharedVideo {...props} /> : <OutputVideo {...props} />
}

/** Une image de la vidéo : seul le début du fichier est lu. */
function StillVideo({ url, style, onReady }: LoopVideoProps) {
  return <video src={`${verseCastAssetUrl(url)}#t=0.1`} muted playsInline preload="metadata" style={style} onLoadedData={onReady} onError={onReady} />
}

function OutputVideo({ url, style, onReady }: LoopVideoProps) {
  const ref = useRef<HTMLVideoElement>(null)
  const readyRef = useRef(onReady)
  readyRef.current = onReady
  useEffect(() => {
    const video = ref.current
    if (!video) return
    // React n'écrit pas toujours l'attribut `muted`, sans lequel la lecture automatique est refusée.
    video.muted = true
    const play = () => void video.play().catch(() => undefined)
    const start = () => {
      alignToClock(video)
      play()
    }
    const check = () => {
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && !video.seeking) readyRef.current?.()
    }
    const fail = () => readyRef.current?.()
    const listeners = new AbortController()
    const { signal } = listeners
    video.addEventListener('loadedmetadata', start, { signal })
    video.addEventListener('error', fail, { signal })
    for (const event of ['loadeddata', 'seeked', 'playing']) video.addEventListener(event, check, { signal })
    if (video.readyState > 0) start()
    // Le navigateur peut suspendre une vidéo cachée : elle repart d'elle-même.
    const resume = window.setInterval(() => video.paused && video.readyState > 0 && play(), CHECK_MS)
    return () => {
      listeners.abort()
      window.clearInterval(resume)
    }
  }, [url])
  return <video ref={ref} src={verseCastAssetUrl(url)} loop muted playsInline preload="auto" style={style} />
}

function SharedVideo({ url, style, onReady }: LoopVideoProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const readyRef = useRef(onReady)
  readyRef.current = onReady
  useEffect(() => {
    const canvas = ref.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    let measuredAt = -Infinity
    let paintedAt = -Infinity
    let width = 0
    let small = false
    return watchVideo(url, {
      fail: () => readyRef.current?.(),
      paint: (video) => {
        if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.seeking) return
        const now = performance.now()
        if (width === 0 || now - measuredAt > CHECK_MS) {
          const shown = canvas.getBoundingClientRect().width
          small = canvas.offsetWidth > 0 && shown / canvas.offsetWidth < THUMBNAIL_SCALE
          width = Math.min(Math.ceil(shown * window.devicePixelRatio), video.videoWidth, MAX_PREVIEW_WIDTH)
          measuredAt = now
        }
        if (width === 0 || (small && now - paintedAt < THUMBNAIL_MS)) return
        const height = Math.round((width * video.videoHeight) / video.videoWidth)
        if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height })
        else context.clearRect(0, 0, width, height)
        context.drawImage(video, 0, 0, width, height)
        paintedAt = now
        readyRef.current?.()
      },
    })
  }, [url])
  return <canvas ref={ref} style={style} />
}

const isFillBlurred = (fill: CanvasFill) => fill.type === 'image' && hasImageBlur(fill.imageBlur)

function fillStyle(fill: CanvasFill): CSSProperties {
  if (fill.type === 'none') return {}
  if (fill.type === 'solid') return { backgroundColor: `var(--vc-motion-fill, ${hexToRgba(fill.color, fill.opacity)})` }
  if (fill.type === 'gradient') {
    return { backgroundImage: `linear-gradient(${fill.angle}deg, ${hexToRgba(fill.from, fill.opacity)}, ${hexToRgba(fill.to, fill.opacity)})` }
  }
  const filter = imageAdjustCss(fill.adjust)
  if (isVideoUrl(fill.url) || isFillBlurred(fill)) return { opacity: fill.opacity, overflow: 'hidden', filter }
  return {
    backgroundImage: `url(${JSON.stringify(verseCastAssetUrl(fill.url) ?? '')})`,
    backgroundSize: fill.fit === 'fill' ? '100% 100%' : fill.fit,
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
    opacity: fill.opacity,
    filter,
  }
}

/** Vidéo ou image floutée d'un remplissage ; une image simple est déjà dans `fillStyle`. */
function FillMedia({ fill }: { fill: CanvasFill }) {
  const mode = useContext(PreviewVideoContext)
  if (fill.type !== 'image') return null
  const video = isVideoUrl(fill.url)
  const picture = video ? <LoopVideo url={fill.url} style={{ display: 'block', width: '100%', height: '100%', objectFit: fill.fit }} /> : null
  if (!isFillBlurred(fill) || (video && mode === 'still')) return picture
  return (
    <BlurredMedia url={fill.url} fit={fill.fit} blur={fill.imageBlur!} output={mode === 'output'}>
      {picture ?? <div style={{ position: 'absolute', inset: 0, ...fillStyle({ ...fill, imageBlur: null, adjust: null, opacity: 1 }) }} />}
    </BlurredMedia>
  )
}

/** Les variables `--vc-motion-…` n'existent que pendant une animation par images clés. */
const radiusOf = (element: CanvasElement) => (element.shape === 'ellipse' ? '50%' : `var(--vc-motion-radius, ${element.radius}px)`)

/** Découpe du remplissage : sa forme, puis ses bords fondus. */
export function outlineOf(element: CanvasElement): CSSProperties {
  const polygon = CANVAS_POLYGONS[element.shape]
  const mask = edgeFadeCss(element.edgeFade)
  return {
    ...(polygon ? { clipPath: `polygon(${polygon.map(([x, y]) => `${x}% ${y}%`).join(', ')})` } : { borderRadius: radiusOf(element) }),
    // Les noms préfixés servent aux anciennes versions d'OBS.
    ...(mask ? { WebkitMaskImage: mask, WebkitMaskComposite: 'source-in', maskImage: mask, maskComposite: 'intersect' } : {}),
  }
}

export function ShapeLayer({ element }: { element: CanvasElement }) {
  const { fill, stroke, shadow } = element
  const polygon = CANVAS_POLYGONS[element.shape]
  if (fill.type === 'none' && stroke.width === 0) return null
  return (
    <div style={{ position: 'absolute', inset: 0, filter: shadow ? `drop-shadow(${shadowCss(shadow)})` : undefined }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          ...fillStyle(fill),
          ...outlineOf(element),
        }}
      >
        <FillMedia fill={fill} />
      </div>
      {stroke.width > 0 ? (
        polygon ? (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}>
            <polygon
              points={polygon.map((point) => point.join(',')).join(' ')}
              fill="none"
              stroke={stroke.color}
              strokeWidth={stroke.width}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        ) : (
          <div style={{ position: 'absolute', inset: 0, boxSizing: 'border-box', border: `${stroke.width}px solid ${stroke.color}`, borderRadius: radiusOf(element) }} />
        )
      ) : null}
    </div>
  )
}

const VALIGN = { top: 'flex-start', middle: 'center', bottom: 'flex-end' } as const

/** Au-delà, la suite prendrait la place du texte en cours. */
const FOLLOW_LINES = 4

/** Suite annoncée sous le texte : elle rapetisse avec lui. */
function FollowText({ follow, content }: { follow: CanvasFollow; content: string }) {
  return (
    <span style={{ display: 'flex', alignItems: 'flex-start', marginTop: '0.3em', color: follow.color, fontSize: `${follow.scale}em`, fontWeight: 600, textAlign: 'left' }}>
      <svg viewBox="0 0 10 20" aria-hidden="true" style={{ flexShrink: 0, width: '0.4em', height: '0.8em', margin: '0.18em 0.4em 0 0.1em' }}>
        <path d="M1.5 3 8.5 10 1.5 17" fill="none" stroke={follow.mark} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span style={{ display: '-webkit-box', minWidth: 0, overflow: 'hidden', WebkitBoxOrient: 'vertical', WebkitLineClamp: FOLLOW_LINES }}>{content}</span>
    </span>
  )
}

/** Largeur moyenne d'un caractère, espaces compris, en part de la taille du texte. */
const AVERAGE_CHARACTER = 0.52
const LINE_SIDE: Partial<Record<CanvasText['align'], string>> = { left: 'flex-start', right: 'flex-end' }

export function TextLayer({ text, content, following, zone }: { text: CanvasText; content: string; following?: string; zone?: { top: number; height: number } }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const { fit, size } = text

  useLayoutEffect(() => {
    const box = boxRef.current
    const body = box?.firstElementChild as HTMLElement | null | undefined
    if (!box || !body) return
    let active = true
    const apply = (value: number) => {
      body.style.fontSize = `${size * value}px`
    }
    const measure = () => {
      if (!active) return
      if (fit === 'none') {
        apply(1)
        return
      }
      const style = getComputedStyle(box)
      const room = box.clientHeight - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom)
      // « Remplir » cherche jusqu'à quatre fois la taille choisie.
      const reach = fit === 'fill' ? 4 : 1
      apply(
        reach *
          findTextFit((value) => {
            apply(value * reach)
            return body.offsetHeight > room || body.scrollWidth > body.clientWidth + 1
          }, 0.2 / reach),
      )
    }
    measure()
    document.fonts?.addEventListener('loadingdone', measure)
    void document.fonts?.ready.then(measure)
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(box)
    return () => {
      active = false
      document.fonts?.removeEventListener('loadingdone', measure)
      observer?.disconnect()
    }
  })

  const shadows = [...buildTextOutline(text.outlineWidth, text.outlineColor), ...(text.shadow ? [shadowCss(text.shadow)] : [])]
  return (
    <div
      ref={boxRef}
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        ...(zone ? { top: zone.top, height: zone.height } : { top: 0, bottom: 0 }),
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: VALIGN[text.valign],
        padding: text.padding,
      }}
    >
      <p
        style={{
          flexShrink: 0,
          width: '100%',
          ...(text.lineLength ? { maxWidth: `${text.lineLength * AVERAGE_CHARACTER}em`, alignSelf: LINE_SIDE[text.align] ?? 'center', textWrap: 'balance' as const } : {}),
          margin: 0,
          color: `var(--vc-motion-text, ${text.color})`,
          fontFamily: text.fontFamily,
          fontSize: size,
          fontStyle: text.italic ? 'italic' : 'normal',
          fontWeight: text.weight,
          letterSpacing: `${text.letterSpacing}em`,
          lineHeight: text.lineHeight,
          textAlign: text.align,
          textDecoration: text.underline ? 'underline' : 'none',
          textShadow: shadows.join(', ') || 'none',
          whiteSpace: 'pre-line',
        }}
      >
        {text.lineFill ? (
          <span
            style={{
              padding: '0.08em 0.3em',
              backgroundColor: hexToRgba(text.lineFill.color, text.lineFill.opacity),
              boxDecorationBreak: 'clone',
              WebkitBoxDecorationBreak: 'clone',
            }}
          >
            {content}
          </span>
        ) : (
          content
        )}
        {text.follow && following ? <FollowText follow={text.follow} content={following} /> : null}
      </p>
    </div>
  )
}

interface CanvasLayerProps {
  design: CanvasDesign
  /** Contenu à l'écran, puis celui qui le remplace pendant un fondu. */
  active: Shown
  incoming: Shown | null
  incomingOpacity: number
  transition: { type: 'fade' | 'slide'; durationMs: number }
  transparent: boolean
  clock: DisplayState['clock']
  overlay?: ScreenOverlay
}

/** Image de la sortie, entre le fond et le texte. */
export function OverlayImage({ overlay }: { overlay: ScreenOverlay }) {
  const { position, marginX, marginY } = overlay
  const right = position.endsWith('right')
  const left = position.endsWith('left')
  const bottom = position.startsWith('bottom')
  const top = position.startsWith('top')
  const style: CSSProperties = {
    position: 'absolute',
    width: `${overlay.scale}%`,
    maxWidth: 'none',
    height: 'auto',
    ...(right ? { right: marginX } : { left: left ? marginX : `calc(50% + ${marginX}px)` }),
    ...(bottom ? { bottom: marginY } : { top: top ? marginY : `calc(50% + ${marginY}px)` }),
    transform: `translate(${left || right ? 0 : '-50%'}, ${top || bottom ? 0 : '-50%'})`,
    opacity: overlay.opacity,
    filter: overlay.blur > 0 ? `blur(${overlay.blur}px)` : undefined,
  }
  return isVideoUrl(overlay.url) ? <LoopVideo url={overlay.url!} style={style} /> : <img alt="" src={verseCastAssetUrl(overlay.url)} style={style} />
}

export function CanvasLayer({ design, active, incoming, incomingOpacity, transition, transparent, clock, overlay }: CanvasLayerProps) {
  const live = useLiveValues(design, clock)
  const before = useMemo(() => buildCanvasValues(active, live), [active, live])
  const after = useMemo(() => (incoming ? buildCanvasValues(incoming, live) : null), [incoming, live])
  const zones = useMemo(() => resolveCanvasTextZones(design.elements, active, before, design.longFrom), [design, active, before])
  const incomingZones = useMemo(
    () => (incoming && after ? resolveCanvasTextZones(design.elements, incoming, after, design.longFrom) : null),
    [design, incoming, after],
  )

  const steps = design.elements.flatMap((element) => {
    const wasShown = isElementShown(element, active, before, design.longFrom)
    const willShow = incoming && after ? isElementShown(element, incoming, after, design.longFrom) : wasShown
    return wasShown || willShow ? [{ element, wasShown, willShow }] : []
  })
  // D'un arrangement à l'autre, un objet identique reste fixe, et garde sa vidéo ou son flou sans les relancer.
  const twins = matchElements(
    steps.filter((step) => !step.willShow).map((step) => step.element),
    steps.filter((step) => !step.wasShown).map((step) => step.element),
  )
  const merged = new Set([...twins.values()].map((element) => element.id))
  const [keys] = useState(() => new Map<string, string>())
  const used = new Set<string>()
  const keyOf = (element: CanvasElement) => {
    let key = keys.get(element.id) ?? element.id
    if (used.has(key)) key = `${element.id}#`
    used.add(key)
    keys.set(element.id, key)
    const twin = twins.get(element.id)
    if (twin) keys.set(twin.id, key)
    return key
  }

  return (
    <div data-canvas-layer="" style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      {transparent ? null : (
        <div style={{ position: 'absolute', inset: 0, background: '#000' }}>
          <div style={{ position: 'absolute', inset: 0, ...fillStyle(design.background) }}>
            <FillMedia fill={design.background} />
          </div>
        </div>
      )}
      {overlay ? <OverlayImage overlay={overlay} /> : null}
      {steps.map(({ element, wasShown, willShow }) => {
        if (merged.has(element.id)) return null
        const twin = twins.get(element.id)
        return (
          <ElementLayer
            key={keyOf(element)}
            element={element}
            zone={zones[element.id]}
            incomingZone={incomingZones?.[twin?.id ?? element.id]}
            before={wasShown ? before : null}
            after={incoming ? (willShow || twin ? after : null) : undefined}
            progress={incomingOpacity}
            transition={transition}
          />
        )
      })}
    </div>
  )
}

interface ElementLayerProps {
  element: CanvasElement
  /** Zone utile du texte, réduite pour ne pas passer sous un titre posé dans le cadre. */
  zone?: CanvasTextZone
  incomingZone?: CanvasTextZone
  before: CanvasValues | null
  /** `undefined` hors transition ; `null` si l'objet disparaît avec le contenu suivant. */
  after: CanvasValues | null | undefined
  progress: number
  transition: CanvasLayerProps['transition']
}

function ElementLayer({ element, zone, incomingZone, before, after, progress, transition }: ElementLayerProps) {
  const { text } = element
  const oldText = text && before ? renderCanvasText(text, before) : null
  const newText = text && after ? renderCanvasText(text, after) : null
  const followingOf = (values: CanvasValues | null | undefined) => (text?.follow && values ? renderCanvasText({ ...text, content: '{{suivant}}' }, values) : undefined)
  const oldFollowing = followingOf(before)
  const newFollowing = followingOf(after)
  const fading = after !== undefined
  const timing = fading ? `opacity ${transition.durationMs}ms ease, transform ${transition.durationMs}ms ease` : undefined
  // Un objet présent avant et après reste fixe : seul son texte change.
  const presence = !fading || (before && after) ? 1 : before ? 1 - progress : progress
  const textChanges = fading && before !== null && after !== null && (oldText !== newText || oldFollowing !== newFollowing)
  const relative = (value?: CanvasTextZone) => (value ? { top: value.top - element.y, height: value.height } : undefined)
  const textZone = relative(zone)
  const nextTextZone = relative(incomingZone) ?? textZone

  const placed: CSSProperties = {
    position: 'absolute',
    left: element.x,
    top: element.y,
    width: element.width,
    height: element.height,
    opacity: element.opacity * presence,
    transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
    transition: timing,
  }

  return (
    <>
      {/* À part : dans un parent translucide, ombré ou fusionné, le flou ne verrait plus le fond. */}
      {element.blur > 0 ? <div data-mixes="" style={{ ...placed, ...outlineOf(element), backdropFilter: `blur(${element.blur}px)` }} /> : null}
      <div data-mixes={element.blend && element.blend !== 'normal' ? '' : undefined} style={{ ...placed, mixBlendMode: element.blend }}>
        <ShapeLayer element={element} />
        {text && textChanges ? (
          <>
            <div style={{ position: 'absolute', inset: 0, opacity: 1 - progress, transition: timing }}>
              <TextLayer text={text} content={oldText!} following={oldFollowing} zone={textZone} />
            </div>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                opacity: progress,
                transform: transition.type === 'slide' && progress < 1 ? 'translateY(24px)' : 'none',
                transition: timing,
              }}
            >
              <TextLayer text={text} content={newText!} following={newFollowing} zone={nextTextZone} />
            </div>
          </>
        ) : text ? (
          <TextLayer text={text} content={(before ? oldText : newText) ?? ''} following={before ? oldFollowing : newFollowing} zone={before ? textZone : nextTextZone} />
        ) : null}
      </div>
    </>
  )
}
