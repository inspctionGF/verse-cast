import { stageRole, themeUsesVariable, type DisplayTransition, type StageDisplayState } from '@verse-cast/shared'
import type { SessionManager } from '../session/manager.js'
import { broadcastLiveStages } from '../stage/broadcast.js'
import type { StageManager } from '../stage/manager.js'
import type { WsHub } from '../ws/hub.js'
import type { ProgramManager } from './program-manager.js'
import { getLiveStageIds, getStageTheme } from '../settings/stages.js'
import { recordSongUse } from '../songs/usage.js'
import { missingTargetMessage, resolveTarget, type DisplayTarget } from './resolve.js'

export interface DisplayContext {
  programManager: ProgramManager
  stageManager: StageManager
  sessionManager: SessionManager
  wsHub: WsHub
}

export function broadcastSession({ wsHub, sessionManager, programManager, stageManager }: DisplayContext): void {
  wsHub.broadcast({
    type: 'session:sync',
    payload: sessionManager.getState(),
  })
  // Un retour scène annonce l'élément suivant, et un canevas peut nommer le service : ils suivent le déroulé.
  const followers = stageManager.getRegistry().stages.filter((stage) => stage.enabled && (stage.role === 'scene' || themeUsesVariable(getStageTheme(stage.id), 'service')))
  if (followers.length > 0) {
    broadcastLiveStages(programManager, stageManager, wsHub, 'stage:state', followers.map((stage) => stage.id))
  }
}

/** Le dernier envoi gagne : le minuteur quitte les écrans qui reçoivent autre chose, ou qu'on vide. */
export function releaseTimer({ stageManager, wsHub }: Pick<DisplayContext, 'stageManager' | 'wsHub'>, stageIds?: string[]): void {
  const timer = stageManager.releaseTimer(stageIds)
  if (timer) wsHub.broadcast({ type: 'timer:sync', payload: timer })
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
  const { reference, song, card } = resolved
  // Une sortie supprimée depuis ne compte plus ; s'il n'en reste aucune, l'envoi va partout.
  const known = options.stageIds?.filter((id) => stageManager.getRegistry().stages.some((stage) => stage.id === id))
  const stageIds = known?.length ? known : undefined
  stageManager.holdOthers(stageIds, programManager.getProgram())
  stageManager.clearStageOverrides(stageIds)
  releaseTimer(context, stageIds)
  programManager.show({ reference, translation, dual, secondaryTranslation, song, card }, options.transition)
  sessionManager.recordHistory(resolved.verses, {
    reference: song?.title ?? reference,
    translation,
    dual,
    secondaryTranslation,
    song: song?.cue,
    card,
  })
  const liveIds = getLiveStageIds()
  const reachesPublic = stageManager.getRegistry().stages.some((stage) => stageRole(stage).id === 'public' && liveIds.includes(stage.id) && (!stageIds || stageIds.includes(stage.id)))
  if (song && reachesPublic) recordSongUse(song.cue.id)
  const states = broadcastLiveStages(programManager, stageManager, wsHub, 'display:verse', stageIds)
  broadcastSession(context)
  return states
}

export type PlayResult = { states: StageDisplayState[]; error?: undefined } | { error: string; status: number }

/** Envoie le premier élément du déroulé, puis l'en retire. */
export function playNextInQueue(context: DisplayContext, options: { stageIds?: string[]; transition?: DisplayTransition } = {}): PlayResult {
  const next = context.sessionManager.peekQueue()
  if (!next) return { error: 'Le déroulé est vide.', status: 409 }
  const states = pushDisplay(context, next, { ...options, stageIds: next.stageIds ?? options.stageIds })
  if (!states) return { error: missingTargetMessage(next), status: 404 }
  context.sessionManager.removeFromQueue(next.id, true)
  broadcastSession(context)
  return { states }
}
