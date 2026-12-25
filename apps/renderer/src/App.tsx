import { useEffect, useMemo, useState } from 'react'
import type { DisplayState, StageRegistry, WsMessage } from '@verse-cast/shared'
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  DEFAULT_STAGE_ID,
  createEmptyDisplayState,
  parseWsMessage,
  serializeWsMessage,
  verseCastWsUrl,
} from '@verse-cast/shared'
import { VerseOverlay } from './VerseOverlay'
import './App.css'

function readStageIdFromUrl(): string {
  const params = new URLSearchParams(window.location.search)
  return params.get('stage') ?? DEFAULT_STAGE_ID
}

function isTransparentOutput(): boolean {
  const params = new URLSearchParams(window.location.search)
  return params.get('transparent') === '1'
}

function isStageMessage(
  message: WsMessage,
  stageId: string,
): message is Extract<WsMessage, { payload: DisplayState }> {
  if (message.type === 'stage:state') {
    return message.stageId === stageId
  }
  if (
    message.type === 'state:sync' ||
    message.type === 'display:verse' ||
    message.type === 'display:black' ||
    message.type === 'display:clear' ||
    message.type === 'display:flip' ||
    message.type === 'display:theme'
  ) {
    const scopedStageId = message.stageId ?? DEFAULT_STAGE_ID
    return scopedStageId === stageId
  }
  return false
}

/** Agrandit ou réduit l'image 1920 × 1080 pour tenir en entier dans l'écran. */
function useFitScale(): number {
  const measure = () => Math.min(window.innerWidth / CANVAS_WIDTH, window.innerHeight / CANVAS_HEIGHT) || 1
  const [scale, setScale] = useState(measure)
  useEffect(() => {
    const update = () => setScale(measure())
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return scale
}

export default function App() {
  const scale = useFitScale()
  const stageId = useMemo(() => readStageIdFromUrl(), [])
  const [state, setState] = useState<DisplayState>(createEmptyDisplayState())
  const forceTransparent = isTransparentOutput()

  useEffect(() => {
    let socket: WebSocket | null = null
    let reconnectTimer: number | undefined
    let disposed = false

    function connect() {
      socket = new WebSocket(verseCastWsUrl())

      socket.addEventListener('open', () => {
        if (disposed) {
          socket?.close()
          return
        }
        socket?.send(
          serializeWsMessage({
            type: 'client:hello',
            payload: { role: 'renderer', stageId },
          }),
        )
      })

      socket.addEventListener('message', (event) => {
        const message = parseWsMessage(String(event.data)) as WsMessage | null
        if (!message) return

        if (message.type === 'stage:sync') {
          return
        }

        if (isStageMessage(message, stageId)) {
          setState(message.payload)
        }
      })

      socket.addEventListener('close', () => {
        if (disposed) return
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
  }, [stageId])

  const shellTransparent =
    (forceTransparent || Boolean(state.theme?.outputTransparent)) && state.mode !== 'black'

  useEffect(() => {
    document.documentElement.classList.toggle('renderer-transparent', shellTransparent)
    document.title = `VerseCast — Sortie ${stageId}`
    return () => document.documentElement.classList.remove('renderer-transparent')
  }, [shellTransparent, stageId])

  const overlayTransparent =
    forceTransparent || Boolean(state.theme?.outputTransparent)

  return (
    <div className={`renderer-shell${shellTransparent ? ' renderer-shell-transparent' : ''}`}>
      <div style={{ transform: scale === 1 ? undefined : `scale(${scale})` }}>
        <VerseOverlay state={state} forceTransparent={overlayTransparent} />
      </div>
    </div>
  )
}

export type { StageRegistry }
