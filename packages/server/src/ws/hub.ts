import type { WebSocket } from 'ws'
import type {
  ClientHelloPayload,
  ClientRole,
  DisplayState,
  StageDisplayState,
  StageRegistry,
  WsMessage,
} from '@verse-cast/shared'
import { DEFAULT_STAGE_ID, serializeWsMessage } from '@verse-cast/shared'

type SocketClient = WebSocket & { readyState: number }

interface ClientMeta {
  role: ClientRole
  stageId?: string
}

export class WsHub {
  private clients = new Map<SocketClient, ClientMeta>()

  add(client: SocketClient): void {
    this.clients.set(client, { role: 'control' })
  }

  remove(client: SocketClient): void {
    this.clients.delete(client)
    this.broadcastOutputs()
  }

  setClientMeta(client: SocketClient, payload: ClientHelloPayload): void {
    this.clients.set(client, {
      role: payload.role,
      stageId: payload.stageId,
    })
    this.broadcastOutputs()
  }

  getClientMeta(client: SocketClient): ClientMeta | undefined {
    return this.clients.get(client)
  }

  /** Écrans publics branchés sur chaque sortie ; le moniteur pasteur ne compte pas. */
  private broadcastOutputs(): void {
    const payload: Record<string, number> = {}
    for (const meta of this.clients.values()) {
      if (meta.role !== 'renderer') continue
      const stageId = meta.stageId ?? DEFAULT_STAGE_ID
      payload[stageId] = (payload[stageId] ?? 0) + 1
    }
    this.broadcast({ type: 'outputs:sync', payload })
  }

  getSubscribedOutputStageIds(): string[] {
    const ids = new Set<string>()
    for (const meta of this.clients.values()) {
      if (meta.role !== 'renderer' && meta.role !== 'monitor') continue
      ids.add(meta.stageId ?? DEFAULT_STAGE_ID)
    }
    return [...ids]
  }

  broadcast(message: WsMessage): void {
    const payload = serializeWsMessage(message)
    for (const client of this.clients.keys()) {
      if (client.readyState === 1) {
        client.send(payload)
      }
    }
  }

  broadcastStageRegistry(registry: StageRegistry): void {
    this.broadcast({ type: 'stage:sync', payload: registry })
  }

  broadcastStageStates(states: StageDisplayState[], messageType: WsMessage['type'] = 'stage:state'): void {
    for (const state of states) {
      this.broadcastStageState(state, messageType)
    }
  }

  broadcastStageState(
    state: StageDisplayState,
    messageType: WsMessage['type'] = 'stage:state',
  ): void {
    const legacyType = mapLegacyDisplayType(messageType)
    const message: WsMessage =
      messageType === 'stage:state'
        ? { type: 'stage:state', stageId: state.stageId, payload: state }
        : {
            type: legacyType,
            stageId: state.stageId,
            payload: state,
          }

    for (const [client, meta] of this.clients) {
      if (client.readyState !== 1) continue
      if (!this.shouldReceiveStage(client, meta, state.stageId)) continue
      client.send(serializeWsMessage(message))
    }
  }

  sync(client: SocketClient, state: DisplayState, stageId = DEFAULT_STAGE_ID): void {
    if (client.readyState !== 1) return
    const payload = state as StageDisplayState
    client.send(
      serializeWsMessage({
        type: 'state:sync',
        stageId,
        payload: payload.stageId ? payload : { ...payload, stageId },
      }),
    )
  }

  syncStageStates(client: SocketClient, states: StageDisplayState[]): void {
    if (client.readyState !== 1) return
    const meta = this.clients.get(client)
    for (const state of states) {
      if (!meta || this.shouldReceiveStage(client, meta, state.stageId)) {
        client.send(
          serializeWsMessage({
            type: 'stage:state',
            stageId: state.stageId,
            payload: state,
          }),
        )
      }
    }
  }

  private shouldReceiveStage(_client: SocketClient, meta: ClientMeta, stageId: string): boolean {
    if (meta.role === 'control' || meta.role === 'preview' || meta.role === 'companion') return true
    if (meta.role === 'renderer' || meta.role === 'monitor') {
      const clientStage = meta.stageId ?? DEFAULT_STAGE_ID
      return clientStage === stageId
    }
    return true
  }
}

function mapLegacyDisplayType(
  messageType: WsMessage['type'],
): 'display:verse' | 'display:clear' | 'display:black' | 'display:flip' | 'display:theme' | 'state:sync' {
  switch (messageType) {
    case 'display:verse':
    case 'display:clear':
    case 'display:black':
    case 'display:flip':
    case 'display:theme':
    case 'state:sync':
      return messageType
    default:
      return 'display:verse'
  }
}
