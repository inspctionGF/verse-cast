import type { DisplayState } from './types.js'
import type { SessionState } from './session-types.js'
import type { AppPreferences } from './preferences.js'
import type { StageDisplayState, StageRegistry } from './stage-types.js'
import type { AutoplayState, SongProposal } from './control.js'
import type { SongCue } from './song-types.js'
import type { TimerState } from './timer.js'

export type ClientRole = 'control' | 'renderer' | 'preview' | 'monitor' | 'companion'

export interface ClientHelloPayload {
  role: ClientRole
  stageId?: string
}

/** Diapositive qui suit celle du chant au programme. */
export interface NextSongSlide {
  reference: string
  song: SongCue
}

export type WsMessage =
  | { type: 'state:sync'; payload: DisplayState; stageId?: string }
  | { type: 'display:verse'; payload: DisplayState; stageId?: string }
  | { type: 'display:clear'; payload: DisplayState; stageId?: string }
  | { type: 'display:black'; payload: DisplayState; stageId?: string }
  | { type: 'display:flip'; payload: DisplayState; stageId?: string }
  | { type: 'display:theme'; payload: DisplayState; stageId?: string }
  | { type: 'stage:sync'; payload: StageRegistry }
  | { type: 'stage:state'; stageId: string; payload: StageDisplayState }
  | { type: 'session:sync'; payload: SessionState }
  | { type: 'song:next'; payload: NextSongSlide | null }
  | { type: 'timer:sync'; payload: TimerState }
  | { type: 'autoplay:sync'; payload: AutoplayState | null }
  | { type: 'proposals:sync'; payload: SongProposal[] }
  /** Nombre d'écrans, sources OBS ou fenêtres qui reçoivent chaque sortie. */
  | { type: 'outputs:sync'; payload: Record<string, number> }
  | { type: 'ndi:state'; payload: NdiRuntimeState }
  | { type: 'ndi:stage:state'; stageId: string; payload: NdiRuntimeState }
  | { type: 'client:hello'; payload: ClientHelloPayload }

export interface NdiTelemetry {
  renderFps: number
  sendFps: number
  droppedFrames: number
  sendFailures: number
  avgFrameMs: number
  p95FrameMs: number
  updatedAt: string
}

export interface NdiRuntimeState {
  stageId?: string
  enabled: boolean
  sourceName: string
  running: boolean
  lastError: string | null
  installed: boolean
  moduleVersion: string | null
  appVersion: string | null
  installPath: string | null
  telemetry: NdiTelemetry | null
  ndiAutoStart: boolean
}

export interface DisplayVerseRequest {
  ref: string
  translation: string
  dual?: boolean
  secondaryTranslation?: string
  stageIds?: string[]
}

export function isStageScopedMessage(
  message: WsMessage,
): message is Extract<WsMessage, { stageId: string }> {
  return 'stageId' in message && typeof message.stageId === 'string'
}

export function parseWsMessage(raw: string): WsMessage | null {
  try {
    const parsed = JSON.parse(raw) as WsMessage
    if (parsed && typeof parsed === 'object' && 'type' in parsed) {
      return parsed
    }
    return null
  } catch {
    return null
  }
}

export function serializeWsMessage(message: WsMessage): string {
  return JSON.stringify(message)
}
