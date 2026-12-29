import '@fontsource-variable/mona-sans/wght.css'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { WELCOME_FADE_MS as FADE_MS, type WelcomeScreen as Welcome } from '@verse-cast/shared'

/** Monogramme de `logo.svg`. */
const MARK = 'M366,166.1l-104.5,202.1h-101l-37-202.1h64.1l28.3,144.9-33.8,10.1h35.8l77.4-155h70.7Z M403.8,213.1l33.8,10.1-17.9,89.8c-.4,2.1,0,4,1.4,5.6,1.3,1.6,3.1,2.5,5.2,2.5h79.1c3.5,0,5.7-1.8,6.6-5.5l2.9-14.7h60.6l-8.1,40.1c-1.5,8.1-5.4,14.6-11.5,19.6-6.2,5-13.3,7.5-21.4,7.5h-150.4c-4.6,0-8.9-1-13-2.9-4-1.9-7.4-4.6-10.1-7.9-2.7-3.4-4.6-7.2-5.8-11.4-1.2-4.2-1.3-8.7-.3-13.3l28-139.4c1.5-8.1,5.4-14.6,11.5-19.6,6.2-5,13.3-7.5,21.4-7.5h147c5.2,0,10.1,1.1,14.6,3.3s8.3,5.2,11.4,8.9c3.1,3.8,5.3,8,6.6,12.8s1.4,9.8.3,15l-5.5,27.1h-60.6l2.6-12.1c.4-2.1,0-4-1.4-5.6-1.3-1.6-3.1-2.5-5.2-2.5h-121.8Z'
const HOUR = new Intl.DateTimeFormat('fr', { hour: '2-digit', minute: '2-digit' })

const SCREEN: CSSProperties = {
  position: 'absolute',
  top: 0,
  left: 0,
  // Au-dessus du minuteur, qui occupe seul une horloge.
  zIndex: 10,
  display: 'grid',
  width: 1920,
  height: 1080,
  placeContent: 'center',
  justifyItems: 'center',
  background: '#08084a',
  color: '#fff',
  fontFamily: "'Mona Sans Variable', system-ui, sans-serif",
  fontSize: 44,
  fontWeight: 500,
  lineHeight: 1.3,
  pointerEvents: 'none',
}

function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  return <time style={{ color: '#b9b9e6', fontVariantNumeric: 'tabular-nums' }}>{HOUR.format(now)}</time>
}

interface WelcomeScreenProps {
  welcome: Welcome | undefined
  /** L'écran noir et la coupe n'attendent aucun fondu. */
  instant: boolean
  /** Temps laissé aux objets qui sortent encore. */
  delayMs: number
}

/** Le logo, le nom de la sortie, et l'heure pour l'équipe. Copie identique dans apps/control et apps/renderer. */
export function WelcomeScreen({ welcome, instant, delayMs }: WelcomeScreenProps) {
  const [shown, setShown] = useState(welcome)
  if (welcome && (welcome.name !== shown?.name || welcome.clock !== shown.clock)) setShown(welcome)
  const leaving = !welcome && shown !== undefined

  useEffect(() => {
    if (!leaving) return
    const timer = window.setTimeout(() => setShown(undefined), instant ? 0 : FADE_MS)
    return () => window.clearTimeout(timer)
  }, [leaving, instant])

  // Déjà là à l'ouverture de la page ; en fondu quand la sortie se vide.
  const ref = useRef<HTMLDivElement>(null)
  const openedRef = useRef(false)
  const visible = welcome !== undefined
  const delayRef = useRef(delayMs)
  delayRef.current = delayMs
  const animationRef = useRef<Animation | null>(null)
  useLayoutEffect(() => {
    const screen = ref.current
    if (!openedRef.current || !screen) return
    const current = animationRef.current
    // Rappelé avant d'être apparu, il repart de son opacité du moment : aucun éclair.
    const opacity = current?.playState === 'running' ? Number(getComputedStyle(screen).opacity) : 1
    current?.cancel()
    animationRef.current = visible
      ? screen.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, delay: delayRef.current, easing: 'ease-out', fill: 'backwards' })
      : screen.animate([{ opacity }, { opacity: 0 }], { duration: FADE_MS, easing: 'ease-out', fill: 'forwards' })
  }, [visible])
  useEffect(() => {
    openedRef.current = true
  }, [])

  if (!shown || (leaving && instant)) return null
  return (
    <div ref={ref} data-welcome style={{ ...SCREEN, opacity: leaving ? 0 : 1 }}>
      <svg viewBox="122 166 479 203" width={210} fill="#f4c464" aria-hidden="true" style={{ marginBottom: 48 }}>
        <path d={MARK} />
      </svg>
      <span style={{ maxWidth: 1400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{shown.name}</span>
      {shown.clock ? <Clock /> : null}
      <span style={{ position: 'absolute', right: 0, bottom: 64, left: 0, color: '#b9b9e6', fontSize: 26, textAlign: 'center' }}>VerseCast NDI</span>
    </div>
  )
}
