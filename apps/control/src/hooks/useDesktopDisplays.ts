import { useCallback, useEffect, useState } from 'react'
import type { DesktopDisplayInfo, DesktopDisplaysPayload } from '../verse-cast-desktop'
import { useVerseCastDesktop } from './useVerseCastDesktop'

export function useDesktopDisplays() {
  const desktop = useVerseCastDesktop()
  const [displays, setDisplays] = useState<DesktopDisplayInfo[]>([])
  const [hasExternal, setHasExternal] = useState(false)
  const [loading, setLoading] = useState(false)

  const applyPayload = useCallback((payload: DesktopDisplaysPayload) => {
    setDisplays(payload.displays)
    setHasExternal(payload.hasExternal)
  }, [])

  const refresh = useCallback(async () => {
    if (!desktop?.listDisplays) return
    setLoading(true)
    try {
      const payload = await desktop.listDisplays()
      applyPayload(payload)
    } finally {
      setLoading(false)
    }
  }, [applyPayload, desktop])

  useEffect(() => {
    if (!desktop) return
    void refresh()
    const unsubscribe = desktop.onDisplaysChanged?.(applyPayload)
    return unsubscribe
  }, [applyPayload, desktop, refresh])

  const projectStage = useCallback(
    async (stageId: string, displayIds: string[], remember = false) => {
      if (!desktop?.projectStage) return false
      const result = await desktop.projectStage(stageId, displayIds, remember)
      return result.ok
    },
    [desktop],
  )

  const identifyDisplays = useCallback(async () => desktop?.identifyDisplays?.(), [desktop])

  return {
    isDesktop: Boolean(desktop),
    displays,
    hasExternal,
    loading,
    refresh,
    projectStage,
    identifyDisplays,
  }
}
