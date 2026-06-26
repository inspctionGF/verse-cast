import { useEffect } from 'react'

/** Maintient l'écran allumé pendant une session active (Wake Lock API). */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active) return

    let lock: WakeLockSentinel | null = null
    let disposed = false

    async function acquire() {
      if (disposed || !('wakeLock' in navigator)) return
      try {
        lock = await navigator.wakeLock.request('screen')
      } catch {
        /* Non supporté ou refusé — dégradation silencieuse */
      }
    }

    void acquire()

    function onVisibilityChange() {
      if (document.visibilityState === 'visible') void acquire()
    }

    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', onVisibilityChange)
      void lock?.release()
    }
  }, [active])
}
