import { useEffect, useState } from 'react'
import type { TimerState } from '@verse-cast/shared'

/** Heure du serveur, rafraîchie plusieurs fois par seconde tant que `ticking` est vrai. */
export function useServerNow(timer: TimerState | null, ticking = true): number {
  const [offset, setOffset] = useState(0)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (timer) setOffset(timer.serverNow - Date.now())
    setNow(Date.now())
  }, [timer])

  useEffect(() => {
    if (!ticking) return
    const interval = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(interval)
  }, [ticking])

  return now + offset
}
