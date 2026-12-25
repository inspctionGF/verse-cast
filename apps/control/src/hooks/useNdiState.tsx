import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { NdiRuntimeState } from '@verse-cast/shared'
import { fetchNdiState } from '../lib/api'
import { subscribeNdiState } from '../lib/ndi-bridge'

interface NdiStateContextValue {
  ndiState: NdiRuntimeState | null
  /** Dernier état connu de chaque sortie, indexé par identifiant. */
  ndiStates: Record<string, NdiRuntimeState>
  setNdiState: (state: NdiRuntimeState) => void
  refreshNdiState: () => Promise<void>
}

const NdiStateContext = createContext<NdiStateContextValue | null>(null)

function ndiStatusSignature(state: NdiRuntimeState | null): string {
  if (!state) return ''
  return [
    state.enabled,
    state.running,
    state.lastError,
    state.installed,
    state.moduleVersion,
    state.appVersion,
    state.installPath,
    state.sourceName,
    state.ndiAutoStart,
  ].join('|')
}

export function NdiStateProvider({ children }: { children: ReactNode }) {
  const [ndiState, setNdiStateRaw] = useState<NdiRuntimeState | null>(null)
  const [ndiStates, setNdiStates] = useState<Record<string, NdiRuntimeState>>({})
  const signatureRef = useRef('')
  const primaryStageRef = useRef<string | undefined>(undefined)

  const setNdiState = useCallback((state: NdiRuntimeState) => {
    const signature = ndiStatusSignature(state)
    signatureRef.current = signature
    primaryStageRef.current = state.stageId
    setNdiStateRaw(state)
  }, [])

  const mergeNdiState = useCallback((incoming: NdiRuntimeState) => {
    const { stageId } = incoming
    if (stageId) setNdiStates((current) => ({ ...current, [stageId]: incoming }))
    if (primaryStageRef.current && stageId && stageId !== primaryStageRef.current) return
    const signature = ndiStatusSignature(incoming)
    if (signature === signatureRef.current) {
      return
    }
    signatureRef.current = signature
    setNdiStateRaw(incoming)
  }, [])

  const refreshNdiState = useCallback(async () => {
    const response = await fetchNdiState()
    setNdiState(response.state)
    setNdiStates(
      Object.fromEntries(response.states.flatMap((item) => (item.stageId ? [[item.stageId, item]] : []))),
    )
  }, [setNdiState])

  useEffect(() => {
    refreshNdiState().catch(console.error)
  }, [refreshNdiState])

  useEffect(() => subscribeNdiState(mergeNdiState), [mergeNdiState])

  const value = useMemo(
    () => ({ ndiState, ndiStates, setNdiState, refreshNdiState }),
    [ndiState, ndiStates, setNdiState, refreshNdiState],
  )

  return <NdiStateContext.Provider value={value}>{children}</NdiStateContext.Provider>
}

export function useNdiState(): NdiStateContextValue {
  const ctx = useContext(NdiStateContext)
  if (!ctx) {
    throw new Error('useNdiState doit être utilisé dans NdiStateProvider')
  }
  return ctx
}
