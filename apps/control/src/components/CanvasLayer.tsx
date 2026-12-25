import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  buildCanvasValues,
  buildTextOutline,
  CANVAS_POLYGONS,
  canvasIsTicking,
  DEFAULT_TIMER_LOOK,
  findTextFit,
  hexToRgba,
  isElementShown,
  isVideoUrl,
  readTimer,
  renderCanvasText,
  verseCastAssetUrl,
  type CanvasDesign,
  type CanvasElement,
  type CanvasFill,
  type CanvasShadow,
  type CanvasText,
  type CanvasValues,
  type DisplayState,
  type ScreenOverlay,
} from '@verse-cast/shared'

/** Copie identique dans apps/control et apps/renderer. */

type Shown = Pick<DisplayState, 'mode' | 'verses' | 'layout' | 'next' | 'publicBlack'>

const HOUR = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
const DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

/** Heure et minuteur. Le public voit 00:00, jamais le dépassement. */
function useLiveValues(design: CanvasDesign, clock: DisplayState['clock']) {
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
  const minuteur = clock ? readTimer(clock.run, now + offset, clock.look ?? DEFAULT_TIMER_LOOK).text : ''
  const minuteurNom = clock?.run.label ?? ''
  return useMemo(() => ({ heure, date, minuteur, minuteur_nom: minuteurNom }), [heure, date, minuteur, minuteurNom])
}

const shadowCss = ({ x, y, blur, color, opacity }: CanvasShadow) => `${x}px ${y}px ${blur}px ${hexToRgba(color, opacity)}`

const THUMBNAIL_SCALE = 0.15
const CHECK_MS = 1500

/**
 * Vidéo muette en boucle. Sa position suit l'horloge : deux copies de la même vidéo, pendant un
 * fondu ou sur deux écrans, montrent la même image. Une vignette reste figée pour ménager l'ordinateur.
 */
export function LoopVideo({ url, style }: { url: string; style?: CSSProperties }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const video = ref.current
    if (!video) return
    // React n'écrit pas toujours l'attribut `muted`, sans lequel la lecture automatique est refusée.
    video.muted = true
    const align = () => {
      if (Number.isFinite(video.duration) && video.duration > 0) video.currentTime = (Date.now() / 1000) % video.duration
    }
    const update = () => {
      const { width } = video.getBoundingClientRect()
      const shown = video.offsetWidth > 0 && width / video.offsetWidth >= THUMBNAIL_SCALE
      if (shown && video.paused) {
        align()
        video.play().catch(() => undefined)
      } else if (!shown && !video.paused) video.pause()
    }
    video.addEventListener('loadedmetadata', update)
    update()
    const interval = window.setInterval(update, CHECK_MS)
    return () => {
      video.removeEventListener('loadedmetadata', update)
      window.clearInterval(interval)
    }
  }, [url])
  return <video ref={ref} src={verseCastAssetUrl(url)} loop muted playsInline preload="auto" style={style} />
}

function fillStyle(fill: CanvasFill): CSSProperties {
  if (fill.type === 'none') return {}
  if (fill.type === 'solid') return { backgroundColor: hexToRgba(fill.color, fill.opacity) }
  if (fill.type === 'gradient') {
    return { backgroundImage: `linear-gradient(${fill.angle}deg, ${hexToRgba(fill.from, fill.opacity)}, ${hexToRgba(fill.to, fill.opacity)})` }
  }
  if (isVideoUrl(fill.url)) return { opacity: fill.opacity, overflow: 'hidden' }
  return {
    backgroundImage: `url(${JSON.stringify(verseCastAssetUrl(fill.url) ?? '')})`,
    backgroundSize: fill.fit === 'fill' ? '100% 100%' : fill.fit,
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
    opacity: fill.opacity,
  }
}

function FillVideo({ fill }: { fill: CanvasFill }) {
  if (fill.type !== 'image' || !isVideoUrl(fill.url)) return null
  return <LoopVideo url={fill.url} style={{ display: 'block', width: '100%', height: '100%', objectFit: fill.fit }} />
}

function ShapeLayer({ element }: { element: CanvasElement }) {
  const { fill, stroke, shadow, blur } = element
  const polygon = CANVAS_POLYGONS[element.shape]
  if (fill.type === 'none' && stroke.width === 0 && blur === 0) return null
  const clip = polygon && `polygon(${polygon.map(([x, y]) => `${x}% ${y}%`).join(', ')})`
  const radius = element.shape === 'ellipse' ? '50%' : element.radius
  return (
    <div style={{ position: 'absolute', inset: 0, filter: shadow ? `drop-shadow(${shadowCss(shadow)})` : undefined }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          ...fillStyle(fill),
          ...(clip ? { clipPath: clip } : { borderRadius: radius }),
          ...(blur > 0 ? { backdropFilter: `blur(${blur}px)` } : {}),
        }}
      >
        <FillVideo fill={fill} />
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
          <div style={{ position: 'absolute', inset: 0, boxSizing: 'border-box', border: `${stroke.width}px solid ${stroke.color}`, borderRadius: radius }} />
        )
      ) : null}
    </div>
  )
}

const VALIGN = { top: 'flex-start', middle: 'center', bottom: 'flex-end' } as const

function TextLayer({ text, content }: { text: CanvasText; content: string }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const { fit, size } = text

  useLayoutEffect(() => {
    const box = boxRef.current
    const body = box?.firstElementChild as HTMLElement | null | undefined
    if (!box || !body) return
    const apply = (value: number) => {
      body.style.fontSize = `${size * value}px`
    }
    const measure = () => {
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
    return () => document.fonts?.removeEventListener('loadingdone', measure)
  })

  const shadows = [...buildTextOutline(text.outlineWidth, text.outlineColor), ...(text.shadow ? [shadowCss(text.shadow)] : [])]
  return (
    <div
      ref={boxRef}
      style={{
        position: 'absolute',
        inset: 0,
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
          margin: 0,
          color: text.color,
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

  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      {transparent ? null : (
        <div style={{ position: 'absolute', inset: 0, background: '#000' }}>
          <div style={{ position: 'absolute', inset: 0, ...fillStyle(design.background) }}>
            <FillVideo fill={design.background} />
          </div>
        </div>
      )}
      {overlay ? <OverlayImage overlay={overlay} /> : null}
      {design.elements.map((element) => {
        const wasShown = isElementShown(element, active, before)
        const willShow = incoming && after ? isElementShown(element, incoming, after) : wasShown
        if (!wasShown && !willShow) return null
        return (
          <ElementLayer
            key={element.id}
            element={element}
            before={wasShown ? before : null}
            after={incoming ? (willShow ? after : null) : undefined}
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
  before: CanvasValues | null
  /** `undefined` hors transition ; `null` si l'objet disparaît avec le contenu suivant. */
  after: CanvasValues | null | undefined
  progress: number
  transition: CanvasLayerProps['transition']
}

function ElementLayer({ element, before, after, progress, transition }: ElementLayerProps) {
  const { text } = element
  const oldText = text && before ? renderCanvasText(text, before) : null
  const newText = text && after ? renderCanvasText(text, after) : null
  const fading = after !== undefined
  const timing = fading ? `opacity ${transition.durationMs}ms ease, transform ${transition.durationMs}ms ease` : undefined
  // Un objet présent avant et après reste fixe : seul son texte change.
  const presence = !fading || (before && after) ? 1 : before ? 1 - progress : progress
  const textChanges = fading && before !== null && after !== null && oldText !== newText

  return (
    <div
      style={{
        position: 'absolute',
        left: element.x,
        top: element.y,
        width: element.width,
        height: element.height,
        opacity: element.opacity * presence,
        transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
        transition: timing,
      }}
    >
      <ShapeLayer element={element} />
      {text && textChanges ? (
        <>
          <div style={{ position: 'absolute', inset: 0, opacity: 1 - progress, transition: timing }}>
            <TextLayer text={text} content={oldText!} />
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
            <TextLayer text={text} content={newText!} />
          </div>
        </>
      ) : text ? (
        <TextLayer text={text} content={(before ? oldText : newText) ?? ''} />
      ) : null}
    </div>
  )
}
