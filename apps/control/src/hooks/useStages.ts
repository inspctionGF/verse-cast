import { useCallback } from 'react'
import type { StageConfig, StageRole } from '@verse-cast/shared'
import {
  createStage,
  deleteStage,
  fetchStagesRuntime,
  setLiveStageIds,
  setPreviewStage,
  updateStage,
} from '../lib/api'

export function useStageActions(onReload: () => Promise<unknown>) {
  const reload = useCallback(async () => {
    await onReload()
  }, [onReload])

  const updateStageConfig = useCallback(async (stageId: string, patch: Partial<StageConfig>) => {
    await updateStage(stageId, patch)
  }, [])

  const addStage = useCallback(
    async (name: string, templateStageId?: string, role?: StageRole) => {
      await createStage(name, templateStageId, role)
      await reload()
    },
    [reload],
  )

  const removeStage = useCallback(
    async (stageId: string) => {
      await deleteStage(stageId)
      await reload()
    },
    [reload],
  )

  const setPreview = useCallback(async (stageId: string) => {
    await setPreviewStage(stageId)
  }, [])

  const setLiveStages = useCallback(async (stageIds: string[]) => {
    await setLiveStageIds(stageIds)
  }, [])

  return {
    updateStageConfig,
    addStage,
    removeStage,
    setPreview,
    setLiveStages,
    fetchStagesRuntime,
  }
}
