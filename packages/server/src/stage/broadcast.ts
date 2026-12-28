import type { ProgramState, StageDisplayState, WsMessage } from '@verse-cast/shared'
import type { ProgramManager } from '../display/program-manager.js'
import { nextSongSlide } from '../display/resolve.js'
import type { StageManager } from '../stage/manager.js'
import type { WsHub } from '../ws/hub.js'
import { getStageRegistry } from '../settings/stages.js'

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
  const compose = () => (stageIds && stageIds.length > 0 ? stageManager.composeAll(program, stageIds) : stageManager.composeEvery(program))
  let states = compose()
  if (stageManager.takeStart()) {
    // Le premier contenu, même destiné à une seule sortie, termine le démarrage des autres.
    states = compose()
    const sent = new Set(states.map((state) => state.stageId))
    wsHub.broadcastStageStates(stageManager.composeEvery(program).filter((state) => !sent.has(state.stageId)))
  }
  wsHub.broadcastStageStates(states, messageType)
  // Un chant retiré de toutes les sorties n'a plus de suite.
  const onAir = program.song && stageManager.activeTargets()?.length !== 0
  wsHub.broadcast({ type: 'song:next', payload: onAir ? nextSongSlide(program.song!.cue) : null })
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
    states: stageManager.composeEvery(program),
    program,
  }
}
