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
    async (stageId: string, displayId: string) => {
      if (!desktop?.projectStage) return false
      const result = await desktop.projectStage(stageId, displayId)
      return result.ok
    },
    [desktop],
  )

  const stopStageProjection = useCallback(
    async (stageId: string) => {
      if (!desktop?.stopStageProjection) return false
      const result = await desktop.stopStageProjection(stageId)
      return result.ok
    },
    [desktop],
  )

  return {
    isDesktop: Boolean(desktop),
    displays,
    hasExternal,
    loading,
    refresh,
    projectStage,
    stopStageProjection,
  }
}
