import { useCallback, useEffect, useMemo, useState } from 'react'
import type {
  AutoplayState,
  SongProposal,
  DisplayState,
  HistoryEntry,
  NextSongSlide,
  ProgramState,
  QueuedVerse,
  SessionService,
  StageDisplayState,
  StageRegistry,
  TimerState,
  WsMessage,
} from '@verse-cast/shared'
import {
  DEFAULT_STAGE_ID,
  createEmptyDisplayState,
  parseWsMessage,
  serializeWsMessage,
} from '@verse-cast/shared'
import { fetchStagesRuntime, fetchMonitorState, getWsUrl } from '../lib/api'
import { emitNdiState } from '../lib/ndi-bridge'

function readMonitorStageId(): string {
  const params = new URLSearchParams(window.location.search)
  return params.get('stage') ?? DEFAULT_STAGE_ID
}

function pickStateForRole(
  stageStates: Record<string, StageDisplayState>,
  registry: StageRegistry | null,
  role: 'control' | 'preview' | 'monitor' | 'companion',
  monitorStageId: string,
): DisplayState {
  const previewStageId = registry?.previewStageId ?? DEFAULT_STAGE_ID
  const targetStageId = role === 'monitor' ? monitorStageId : previewStageId
  return stageStates[targetStageId] ?? createEmptyDisplayState()
}

export function useDisplayState(
  role: 'control' | 'preview' | 'monitor' | 'companion' = 'control',
  options?: { monitorStageId?: string },
) {
  const monitorStageId =
    role === 'monitor'
      ? (options?.monitorStageId ?? readMonitorStageId())
      : DEFAULT_STAGE_ID
  const [stageStates, setStageStates] = useState<Record<string, StageDisplayState>>({})
  const [registry, setRegistry] = useState<StageRegistry | null>(null)
  const [program, setProgram] = useState<ProgramState | null>(null)
  const [connected, setConnected] = useState(false)
  const [queue, setQueue] = useState<QueuedVerse[]>([])
  const [played, setPlayed] = useState<QueuedVerse[]>([])
  const [service, setService] = useState<SessionService | null>(null)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [songNext, setSongNext] = useState<NextSongSlide | null>(null)
  const [timer, setTimer] = useState<TimerState | null>(null)
  const [autoplay, setAutoplay] = useState<AutoplayState | null>(null)
  const [proposals, setProposals] = useState<SongProposal[]>([])
  /** Écrans branchés sur chaque sortie. */
  const [receivers, setReceivers] = useState<Record<string, number>>({})

  const state = useMemo(
    () => pickStateForRole(stageStates, registry, role, monitorStageId),
    [stageStates, registry, role, monitorStageId],
  )

  useEffect(() => {
    if (role === 'monitor') {
      void fetchMonitorState(monitorStageId)
        .then((runtime) => {
          setRegistry(runtime.registry)
          setProgram(runtime.program)
          setStageStates({
            [monitorStageId]: { ...runtime.state, stageId: monitorStageId },
          })
        })
        .catch(console.error)
      return
    }

    void fetchStagesRuntime()
      .then((runtime) => {
        setRegistry(runtime.registry)
        setProgram(runtime.program)
        setStageStates(
          Object.fromEntries(runtime.states.map((item) => [item.stageId, item])),
        )
      })
      .catch(console.error)
  }, [role, monitorStageId])

  useEffect(() => {
    let socket: WebSocket | null = null
    let reconnectTimer: number | undefined
    let disposed = false

    function connect() {
      socket = new WebSocket(getWsUrl())

      socket.addEventListener('open', () => {
        if (disposed) {
          socket?.close()
          return
        }
        setConnected(true)
        socket?.send(
          serializeWsMessage({
            type: 'client:hello',
            payload: {
              role,
              ...(role === 'monitor' ? { stageId: monitorStageId } : {}),
            },
          }),
        )
      })

      socket.addEventListener('message', (event) => {
        const message = parseWsMessage(String(event.data)) as WsMessage | null
        if (!message) return

        if (message.type === 'stage:sync') {
          setRegistry(message.payload)
          return
        }

        if (message.type === 'stage:state') {
          if (role === 'monitor' && message.stageId !== monitorStageId) return
          setStageStates((current) => ({
            ...current,
            [message.stageId]: message.payload,
          }))
          return
        }

        if (
          message.type === 'state:sync' ||
          message.type === 'display:verse' ||
          message.type === 'display:black' ||
          message.type === 'display:clear' ||
          message.type === 'display:flip' ||
          message.type === 'display:theme'
        ) {
          const stageId = message.stageId ?? DEFAULT_STAGE_ID
          if (role === 'monitor' && stageId !== monitorStageId) return
          setStageStates((current) => ({
            ...current,
            [stageId]: { ...message.payload, stageId },
          }))
        }

        if (message.type === 'outputs:sync') {
          setReceivers(message.payload)
        }

        if (message.type === 'autoplay:sync') {
          setAutoplay(message.payload)
        }

        if (message.type === 'proposals:sync') {
          setProposals(message.payload)
        }

        if (message.type === 'song:next') {
          setSongNext(message.payload)
        }

        if (message.type === 'timer:sync') {
          setTimer(message.payload)
        }

        if (message.type === 'session:sync') {
          setQueue(message.payload.queue)
          setPlayed(message.payload.played)
          setService(message.payload.service)
          setHistory(message.payload.history)
        }

        if (message.type === 'ndi:state' || message.type === 'ndi:stage:state') {
          emitNdiState(message.payload)
        }
      })

      socket.addEventListener('close', () => {
        if (disposed) return
        setConnected(false)
        reconnectTimer = window.setTimeout(connect, 1500)
      })

      socket.addEventListener('error', () => {
        socket?.close()
      })
    }

    connect()

    return () => {
      disposed = true
      window.clearTimeout(reconnectTimer)
      const ws = socket
      if (!ws) return
      ws.onopen = null
      ws.onmessage = null
      ws.onerror = null
      ws.onclose = null
      if (ws.readyState === WebSocket.OPEN) {
        ws.close()
      }
    }
  }, [role, monitorStageId])

  const refreshStages = useCallback(async () => {
    const runtime = await fetchStagesRuntime()
    setRegistry(runtime.registry)
    setProgram(runtime.program)
    setStageStates(Object.fromEntries(runtime.states.map((item) => [item.stageId, item])))
    return runtime
  }, [])

  return {
    state,
    stageStates,
    registry,
    program,
    connected,
    queue,
    history,
    songNext,
    timer,
    autoplay,
    proposals,
    receivers,
    played,
    service,
    setQueue,
    setHistory,
    refreshStages,
    previewStageId: registry?.previewStageId ?? DEFAULT_STAGE_ID,
  }
}
