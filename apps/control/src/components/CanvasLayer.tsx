import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  buildCanvasValues,
  buildTextOutline,
  CANVAS_POLYGONS,
  canvasIsTicking,
  findTextFit,
  formatTimer,
  hexToRgba,
  isElementShown,
  renderCanvasText,
  timerRemaining,
  verseCastAssetUrl,
  type CanvasDesign,
  type CanvasElement,
  type CanvasFill,
  type CanvasShadow,
  type CanvasText,
  type CanvasValues,
  type DisplayState,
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
  const minuteur = clock ? formatTimer(Math.max(0, timerRemaining(clock.run, now + offset))) : ''
  const minuteurNom = clock?.run.label ?? ''
  return useMemo(() => ({ heure, date, minuteur, minuteur_nom: minuteurNom }), [heure, date, minuteur, minuteurNom])
}

const shadowCss = ({ x, y, blur, color, opacity }: CanvasShadow) => `${x}px ${y}px ${blur}px ${hexToRgba(color, opacity)}`

function fillStyle(fill: CanvasFill): CSSProperties {
  if (fill.type === 'none') return {}
  if (fill.type === 'solid') return { backgroundColor: hexToRgba(fill.color, fill.opacity) }
  if (fill.type === 'gradient') {
    return { backgroundImage: `linear-gradient(${fill.angle}deg, ${hexToRgba(fill.from, fill.opacity)}, ${hexToRgba(fill.to, fill.opacity)})` }
  }
  return {
    backgroundImage: `url(${JSON.stringify(verseCastAssetUrl(fill.url) ?? '')})`,
    backgroundSize: fill.fit === 'fill' ? '100% 100%' : fill.fit,
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
    opacity: fill.opacity,
  }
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
      />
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
}

export function CanvasLayer({ design, active, incoming, incomingOpacity, transition, transparent, clock }: CanvasLayerProps) {
  const live = useLiveValues(design, clock)
  const before = useMemo(() => buildCanvasValues(active, live), [active, live])
  const after = useMemo(() => (incoming ? buildCanvasValues(incoming, live) : null), [incoming, live])

  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      {transparent ? null : <div style={{ position: 'absolute', inset: 0, ...fillStyle(design.background) }} />}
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
