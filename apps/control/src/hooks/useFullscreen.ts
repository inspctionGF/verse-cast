import { useCallback, useEffect, useState } from 'react'

/** Plein écran de la page (API Fullscreen), état synchronisé avec le navigateur. */
export function useFullscreen() {
  const [active, setActive] = useState(() => document.fullscreenElement !== null)
  const [supported] = useState(() => Boolean(document.fullscreenEnabled))

  useEffect(() => {
    const sync = () => setActive(document.fullscreenElement !== null)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  const toggle = useCallback(async (): Promise<boolean> => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
      } else if (document.fullscreenEnabled) {
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
      } else {
        return false
      }
      return true
    } catch {
      return false
    }
  }, [])

  return { active, toggle, supported }
}
