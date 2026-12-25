import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import {
  DEFAULT_TIMER_LOOK,
  readTimer,
  resolveTextShadow,
  timerRemaining,
  type ThemeConfig,
  type TimerLook,
  type TimerOverlayState,
  type TimerPhase,
} from '@verse-cast/shared'

interface TimerOverlayProps {
  timer: TimerOverlayState
  theme: ThemeConfig
  /** Fait défiler les secondes ici : le reste de l'affichage n'est pas redessiné. */
  onVisibleChange?: (visible: boolean) => void
}

const FLASH_MS = 3000
/** Moins de trois éclats par seconde, seuil au-delà duquel un clignotement peut être dangereux. */
const BLINK_MS = 400
const DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

const clockText = (now: number, { clockSeconds, clock12h }: TimerLook) =>
  new Intl.DateTimeFormat(clock12h ? 'en-US' : 'fr-FR', {
    hour: clock12h ? 'numeric' : '2-digit',
    minute: '2-digit',
    ...(clockSeconds ? { second: '2-digit' } : {}),
    hour12: clock12h,
  }).format(now)

/** Copie identique dans apps/control et apps/renderer. */
export function TimerOverlay({ timer, theme, onVisibleChange }: TimerOverlayProps) {
  const { run, mode, flashAt = 0 } = timer
  const board = mode === 'board'
  const look = timer.look ?? DEFAULT_TIMER_LOOK
  const [offset, setOffset] = useState(() => timer.serverNow - Date.now())
  const [local, setLocal] = useState(() => Date.now())
  const flashing = flashAt + FLASH_MS > timer.serverNow
  const ticking = board || flashing || look.showClock || run?.endsAt != null

  useEffect(() => {
    setOffset(timer.serverNow - Date.now())
    setLocal(Date.now())
    if (!ticking) return
    const interval = window.setInterval(() => setLocal(Date.now()), 100)
    return () => window.clearInterval(interval)
  }, [timer, ticking])

  const now = local + offset
  const reading = run ? readTimer(run, now, look) : null
  const ended = Boolean(run && !run.up && timerRemaining(run, now) <= 0)
  const visible = board || !(ended && timer.hideAtZero)

  useEffect(() => {
    onVisibleChange?.(visible)
    return () => onVisibleChange?.(false)
  }, [visible, onVisibleChange])

  if (!visible) return null

  const themed = !board && look.followTheme
  const color = themed ? theme.textColor : look.color
  const accent = themed ? theme.referenceColor : look.accent
  const timeFont = themed ? theme.fontFamily : look.timeFont
  const labelFont = themed ? theme.fontFamily : look.labelFont
  const phaseColor: Record<TimerPhase, string> = { normal: color, warning: look.warnColor, critical: look.criticalColor, over: look.criticalColor }
  const blinks =
    reading && run?.endsAt != null && ((look.flash !== 'never' && reading.phase === 'over') || (look.flash === 'critical' && reading.phase === 'critical'))
  const dimmed = Boolean(blinks) && Math.floor(now / BLINK_MS) % 2 === 1
  const flash =
    now - flashAt < FLASH_MS ? (
      <div style={{ position: 'absolute', inset: 0, zIndex: 9, background: '#fff', opacity: Math.floor((now - flashAt) / BLINK_MS) % 2 === 0 ? 0.9 : 0 }} />
    ) : null
  const timeStyle: CSSProperties = {
    color: reading ? phaseColor[reading.phase] : color,
    fontFamily: timeFont,
    fontStyle: look.italic ? 'italic' : 'normal',
    fontWeight: look.bold ? 800 : 400,
    fontVariantNumeric: 'tabular-nums',
    lineHeight: 1,
    opacity: dimmed ? 0.25 : 1,
    textDecoration: look.underline ? 'underline' : 'none',
  }

  if (mode === 'corner' && reading) {
    return (
      <>
        <div
          style={{
            position: 'absolute',
            top: 48,
            right: 56,
            zIndex: 6,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            gap: 4,
            textShadow: resolveTextShadow(theme),
          }}
        >
          {look.showLabel && run?.label ? <span style={{ color: accent, fontFamily: labelFont, fontSize: 24 * look.labelScale, fontWeight: 600, lineHeight: 1.2 }}>{run.label}</span> : null}
          <span style={{ ...timeStyle, fontSize: 64 }}>
            <Digits text={reading.text} decoration={timeStyle.textDecoration} />
          </span>
        </div>
        {flash}
      </>
    )
  }

  const paused = run !== null && run.endsAt === null
  const showsClock = !reading || (paused && look.clockOnPause)
  const small: CSSProperties = { fontFamily: labelFont, fontWeight: 600, lineHeight: 1.2 }
  const alignItems = { left: 'flex-start', center: 'center', right: 'flex-end' }[look.align]
  const hasFoot = !showsClock && (look.showClock || (look.showNext && timer.next))

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 6,
        display: 'flex',
        flexDirection: 'column',
        gap: 28,
        padding: '70px 80px',
        boxSizing: 'border-box',
        background: themed || theme.outputTransparent ? undefined : look.background,
        textAlign: look.align,
        textShadow: themed ? resolveTextShadow(theme) : undefined,
      }}
    >
      <Entrance key={showsClock ? 'heure' : 'minuteur'} look={look}>
        {showsClock ? (
          <span style={{ ...small, color: accent, fontSize: 60 * look.labelScale }}>{DAY.format(now)}</span>
        ) : look.showLabel && run?.label ? (
          <span style={{ ...small, color: accent, fontSize: 64 * look.labelScale }}>{run.label}</span>
        ) : null}
        <BigText text={showsClock ? clockText(now, look) : reading.text} size={look.size} alignItems={alignItems} style={showsClock ? { ...timeStyle, color, opacity: 1 } : timeStyle} />
        {!showsClock && look.showProgress && reading.progress !== null ? (
          <div style={{ flexShrink: 0, height: 14, overflow: 'hidden', borderRadius: 7, background: 'rgb(128 128 128 / 0.35)' }}>
            <div style={{ width: `${reading.progress * 100}%`, height: '100%', background: reading.phase === 'normal' ? accent : phaseColor[reading.phase] }} />
          </div>
        ) : null}
        {hasFoot ? (
          <div style={{ ...small, display: 'flex', flexShrink: 0, justifyContent: look.showNext && timer.next && look.showClock ? 'space-between' : alignItems, gap: 40, color, fontSize: 44 * look.labelScale, opacity: 0.75 }}>
            {look.showNext && timer.next ? <span>Ensuite : {timer.next}</span> : null}
            {look.showClock ? <span style={{ fontVariantNumeric: 'tabular-nums' }}>{clockText(now, look)}</span> : null}
          </div>
        ) : null}
      </Entrance>
      {flash}
    </div>
  )
}

/** Anime le passage entre l'heure et le minuteur. */
function Entrance({ look, children }: { look: TimerLook; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const { animation, animationMs } = look
  useLayoutEffect(() => {
    if (animation === 'none' || animationMs === 0) return
    const from = { fade: {}, slide: { transform: 'translateY(60px)' }, zoom: { transform: 'scale(0.9)' } }[animation]
    const playing = ref.current?.animate([{ opacity: 0, ...from }, { opacity: 1, transform: 'none' }], { duration: animationMs, easing: 'ease-out' })
    return () => playing?.cancel()
  }, [animation, animationMs])
  return (
    <div ref={ref} style={{ display: 'flex', minHeight: 0, flex: '1 1 0', flexDirection: 'column', gap: 28 }}>
      {children}
    </div>
  )
}

/** Chaque chiffre occupe la largeur d'un zéro : rien ne bouge quand les secondes défilent, même sans chiffres tabulaires. */
function Digits({ text, decoration }: { text: string; decoration: CSSProperties['textDecoration'] }) {
  return [...text].map((character, index) =>
    /\d/.test(character) ? (
      <span key={index} style={{ display: 'inline-block', width: '1ch', textAlign: 'center', textDecoration: decoration }}>
        {character}
      </span>
    ) : (
      character
    ),
  )
}

const PROBE = 200

/** Chiffres aussi grands que la place le permet, ou à la taille choisie si elle tient. */
function BigText({ text, size, alignItems, style }: { text: string; size: number | null; alignItems: string; style: CSSProperties }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLSpanElement>(null)
  const shape = text.replace(/\d/g, '0')

  useLayoutEffect(() => {
    const fit = () => {
      const box = boxRef.current
      const body = textRef.current
      if (!box || !body) return
      body.style.fontSize = `${PROBE}px`
      const most = PROBE * Math.min(box.clientWidth / body.offsetWidth, box.clientHeight / body.offsetHeight)
      body.style.fontSize = `${Math.floor(Math.min(size ?? most, most))}px`
    }
    fit()
    document.fonts?.addEventListener('loadingdone', fit)
    const observer = new ResizeObserver(fit)
    observer.observe(boxRef.current!)
    return () => {
      document.fonts?.removeEventListener('loadingdone', fit)
      observer.disconnect()
    }
  }, [shape, size, style.fontFamily, style.fontWeight, style.fontStyle])

  return (
    <div ref={boxRef} style={{ display: 'flex', minHeight: 0, flex: '1 1 0', alignItems: 'center', justifyContent: alignItems, overflow: 'hidden' }}>
      <span ref={textRef} style={{ ...style, whiteSpace: 'nowrap' }}>
        <Digits text={text} decoration={style.textDecoration} />
      </span>
    </div>
  )
}
