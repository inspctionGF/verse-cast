import { useEffect, useState } from 'react'
import type { VerseCastDesktopBridge } from '../verse-cast-desktop'

function readDesktopBridge(): VerseCastDesktopBridge | null {
  if (typeof window === 'undefined') return null
  return window.verseCastDesktop ?? null
}

export function useVerseCastDesktop(): VerseCastDesktopBridge | null {
  const [desktop, setDesktop] = useState<VerseCastDesktopBridge | null>(readDesktopBridge)

  useEffect(() => {
    const bridge = readDesktopBridge()
    if (bridge) {
      setDesktop(bridge)
      return
    }

    const timer = window.setTimeout(() => {
      setDesktop(readDesktopBridge())
    }, 0)

    return () => window.clearTimeout(timer)
  }, [])

  return desktop
}

export function useIntegratedTitleBar(): boolean {
  const desktop = useVerseCastDesktop()
  if (desktop?.showIntegratedTitleBar) return true

  if (typeof navigator === 'undefined') return false

  const isElectron = /\bElectron\b/i.test(navigator.userAgent)
  if (!isElectron) return false

  const platform = desktop?.platform ?? navigator.platform.toLowerCase()
  return platform.includes('win')
}
