import type { StageConfig } from '@verse-cast/shared'

export type StageWindowMode = 'background' | 'projection' | 'preview'

export interface PlannedWindow {
  key: string
  mode: StageWindowMode
  displayId: string | null
}

export const projectionKey = (stageId: string, displayId: string) => `${stageId}@${displayId}`

/** Fenêtres qu'une sortie doit avoir : une par écran choisi et branché. */
export function planStageWindows(
  stage: Pick<StageConfig, 'id' | 'electron'>,
  connectedDisplayIds: string[],
  outputOnly = false,
): PlannedWindow[] {
  if (outputOnly) return [{ key: stage.id, mode: 'preview', displayId: null }]
  const projections = (stage.electron?.displayIds ?? [])
    .filter((displayId) => connectedDisplayIds.includes(displayId))
    .map((displayId) => ({ key: projectionKey(stage.id, displayId), mode: 'projection' as const, displayId }))
  if (projections.length > 0) return projections
  return stage.electron?.openOnStart ? [{ key: stage.id, mode: 'background', displayId: null }] : []
}
