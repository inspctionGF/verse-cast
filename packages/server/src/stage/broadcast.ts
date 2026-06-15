import type { ProgramState, StageDisplayState, WsMessage } from '@verse-cast/shared'
import type { ProgramManager } from '../display/program-manager.js'
import type { StageManager } from '../stage/manager.js'
import type { WsHub } from '../ws/hub.js'
import { getStageRegistry, resolveTargetStageIds } from '../settings/stages.js'

export function broadcastStageRegistry(wsHub: WsHub): void {
  wsHub.broadcastStageRegistry(getStageRegistry())
}

export function broadcastLiveStages(
  programManager: ProgramManager,
  stageManager: StageManager,
  wsHub: WsHub,
  messageType: Extract<
    WsMessage['type'],
    'display:verse' | 'display:clear' | 'display:black' | 'display:flip' | 'display:theme' | 'stage:state'
  > = 'stage:state',
  stageIds?: string[],
): StageDisplayState[] {
  const program = programManager.getProgram()
  const liveTargets = resolveTargetStageIds(stageIds)
  const subscribed = wsHub.getSubscribedOutputStageIds()
  const targets = [...new Set([...liveTargets, ...subscribed])]
  const states = targets.map((targetStageId) =>
    stageManager.composeStageState(targetStageId, program),
  )
  wsHub.broadcastStageStates(states, messageType)
  return states
}

export function getRuntimeStageResponse(
  programManager: ProgramManager,
  stageManager: StageManager,
): {
  registry: ReturnType<typeof getStageRegistry>
  states: StageDisplayState[]
  program: ProgramState
} {
  const program = programManager.getProgram()
  return {
    registry: stageManager.getRegistry(),
    states: stageManager.composeLive(program),
    program,
  }
}
