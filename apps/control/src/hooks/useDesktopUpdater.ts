import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DesktopUpdateStatus } from '../verse-cast-desktop'
import { useAutoDownloadUpdates } from './useAutoDownloadUpdates'
import { useVerseCastDesktop } from './useVerseCastDesktop'

export function useDesktopUpdater() {
  const desktop = useVerseCastDesktop()
  const { autoDownload } = useAutoDownloadUpdates()
  const [status, setStatus] = useState<DesktopUpdateStatus | null>(null)
  const autoStartedFor = useRef<string | null>(null)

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

  // Une version disponible se télécharge d'elle-même en arrière-plan, une fois par version.
  useEffect(() => {
    if (!desktop || !autoDownload) return
    if (status?.phase !== 'available' || !status.availableVersion) return
    if (autoStartedFor.current === status.availableVersion) return
    autoStartedFor.current = status.availableVersion
    void desktop.downloadUpdate()
  }, [desktop, autoDownload, status])

  const checkForUpdates = useCallback(async () => {
    if (!desktop) return null
    const next = await desktop.checkForUpdates()
    setStatus(next)
    return next
  }, [desktop])

  const downloadUpdate = useCallback(async () => desktop?.downloadUpdate(), [desktop])
  const cancelDownload = useCallback(async () => desktop?.cancelUpdateDownload(), [desktop])

  const installUpdate = useCallback(async () => {
    if (!desktop) return
    await desktop.installUpdate()
  }, [desktop])

  return useMemo(
    () => ({ isDesktop: Boolean(desktop), status, checkForUpdates, downloadUpdate, cancelDownload, installUpdate }),
    [desktop, status, checkForUpdates, downloadUpdate, cancelDownload, installUpdate],
  )
}
