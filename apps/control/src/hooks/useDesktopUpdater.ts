import { useCallback, useEffect, useState } from 'react'
import type { DesktopUpdateStatus } from '../verse-cast-desktop'
import { useVerseCastDesktop } from './useVerseCastDesktop'

export function useDesktopUpdater() {
  const desktop = useVerseCastDesktop()
  const [status, setStatus] = useState<DesktopUpdateStatus | null>(null)

  useEffect(() => {
    if (!desktop) {
      setStatus(null)
      return
    }

    let cancelled = false

    void desktop.getUpdateStatus().then((initial) => {
      if (!cancelled) setStatus(initial)
    })

    const unsubscribe = desktop.onUpdateStatus((next) => {
      setStatus(next)
    })

    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [desktop])

  const checkForUpdates = useCallback(async () => {
    if (!desktop) return null
    const next = await desktop.checkForUpdates()
    setStatus(next)
    return next
  }, [desktop])

  const installUpdate = useCallback(async () => {
    if (!desktop) return
    await desktop.installUpdate()
  }, [desktop])

  return {
    isDesktop: Boolean(desktop),
    status,
    checkForUpdates,
    installUpdate,
  }
}
