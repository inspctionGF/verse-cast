import { useEffect, useState } from 'react'
import { formatTimer, resolveTextShadow, timerRemaining, type ThemeConfig, type TimerOverlayState } from '@verse-cast/shared'

interface TimerOverlayProps {
  timer: TimerOverlayState
  theme: ThemeConfig
  /** Fait défiler les secondes ici : le reste de l'affichage n'est pas redessiné. */
  onVisibleChange?: (visible: boolean) => void
}

/** Copie identique dans apps/control et apps/renderer. */
export function TimerOverlay({ timer, theme, onVisibleChange }: TimerOverlayProps) {
  const [offset, setOffset] = useState(() => timer.serverNow - Date.now())
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    setOffset(timer.serverNow - Date.now())
    setNow(Date.now())
    if (timer.run.endsAt === null) return
    const interval = window.setInterval(() => setNow(Date.now()), 200)
    return () => window.clearInterval(interval)
  }, [timer])

  const remaining = timerRemaining(timer.run, now + offset)
  const visible = remaining > 0 || !timer.hideAtZero

  useEffect(() => {
    onVisibleChange?.(visible)
    return () => onVisibleChange?.(false)
  }, [visible, onVisibleChange])

  if (!visible) return null
  // Le public voit 00:00 ; seuls la régie et le pasteur voient le dépassement.
  const time = formatTimer(Math.max(0, remaining))
  const full = timer.mode === 'full'

  return (
    <div
      style={{
        position: 'absolute',
        zIndex: 6,
        display: 'flex',
        flexDirection: 'column',
        gap: full ? 24 : 4,
        color: theme.textColor,
        textShadow: resolveTextShadow(theme),
        fontVariantNumeric: 'tabular-nums',
        ...(full
          ? { inset: 0, alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 80 }
          : { top: 48, right: 56, alignItems: 'flex-end', textAlign: 'right' }),
      }}
    >
      {timer.run.label ? (
        <span style={{ color: theme.referenceColor, fontSize: full ? 56 : 24, fontWeight: 600, lineHeight: 1.2 }}>
          {timer.run.label}
        </span>
      ) : null}
      <span style={{ fontSize: full ? 280 : 64, fontWeight: 700, lineHeight: 1 }}>{time}</span>
    </div>
  )
}
