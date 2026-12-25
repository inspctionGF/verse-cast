import { stageRole, type DisplayTransition, type StageDisplayState } from '@verse-cast/shared'
import type { SessionManager } from '../session/manager.js'
import { broadcastLiveStages } from '../stage/broadcast.js'
import type { StageManager } from '../stage/manager.js'
import type { WsHub } from '../ws/hub.js'
import type { ProgramManager } from './program-manager.js'
import { getLiveStageIds } from '../settings/stages.js'
import { recordSongUse } from '../songs/usage.js'
import { resolveTarget, type DisplayTarget } from './resolve.js'

export interface DisplayContext {
  programManager: ProgramManager
  stageManager: StageManager
  sessionManager: SessionManager
  wsHub: WsHub
}

export function broadcastSession({ wsHub, sessionManager, programManager, stageManager }: DisplayContext): void {
  wsHub.broadcast({
    type: 'session:sync',
    payload: { queue: sessionManager.getQueue(), history: sessionManager.getHistory() },
  })
  // Un retour scène annonce l'élément suivant : il suit le déroulé.
  const scenes = stageManager.getRegistry().stages.filter((stage) => stage.role === 'scene' && stage.enabled)
  if (scenes.length > 0) {
    broadcastLiveStages(programManager, stageManager, wsHub, 'stage:state', scenes.map((stage) => stage.id))
  }
}

/** Envoie un verset ou une diapositive de chant au programme ; null si l'élément est introuvable. */
export function pushDisplay(
  context: DisplayContext,
  target: DisplayTarget,
  options: { stageIds?: string[]; transition?: DisplayTransition } = {},
): StageDisplayState[] | null {
  const resolved = resolveTarget(target)
  if (!resolved) return null

  const { programManager, stageManager, sessionManager, wsHub } = context
  const { translation, dual, secondaryTranslation } = target
  const { reference, song } = resolved
  stageManager.clearStageOverrides(options.stageIds)
  programManager.show({ reference, translation, dual, secondaryTranslation, song }, options.transition)
  sessionManager.recordHistory(resolved.verses, {
    reference: song?.title ?? reference,
    translation,
    dual,
    secondaryTranslation,
    song: song?.cue,
  })
  const liveIds = getLiveStageIds()
  const reachesPublic = stageManager.getRegistry().stages.some((stage) => stageRole(stage).id === 'public' && liveIds.includes(stage.id))
  if (song && reachesPublic) recordSongUse(song.cue.id)
  const states = broadcastLiveStages(programManager, stageManager, wsHub, 'display:verse', options.stageIds)
  broadcastSession(context)
  return states
}
