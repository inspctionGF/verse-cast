import { useCallback, useRef, useState } from 'react'

const MAX_STEPS = 200
const TYPING_PAUSE_MS = 900

/**
 * Valeur avec annulation. Deux modifications qui portent la même `burst` à moins d'une seconde
 * d'écart (la frappe dans un champ) se fondent en une seule étape.
 */
export function useUndoable<T>(initial: () => T) {
  const [timeline, setTimeline] = useState(() => ({ steps: [initial()], at: 0 }))
  const lastRef = useRef<{ burst?: string; time: number }>({ time: 0 })

  const set = useCallback((value: T, burst?: string) => {
    const now = Date.now()
    const last = lastRef.current
    const extend = burst !== undefined && burst === last.burst && now - last.time < TYPING_PAUSE_MS
    lastRef.current = { burst, time: now }
    setTimeline(({ steps, at }) => {
      const kept = steps.slice(0, extend && at > 0 ? at : at + 1).slice(-MAX_STEPS)
      return { steps: [...kept, value], at: kept.length }
    })
  }, [])

  const go = useCallback((offset: 1 | -1) => {
    lastRef.current = { time: 0 }
    setTimeline(({ steps, at }) => ({ steps, at: Math.min(steps.length - 1, Math.max(0, at + offset)) }))
  }, [])

  return {
    value: timeline.steps[timeline.at]!,
    set,
    undo: useCallback(() => go(-1), [go]),
    redo: useCallback(() => go(1), [go]),
    canUndo: timeline.at > 0,
    canRedo: timeline.at < timeline.steps.length - 1,
  }
}
