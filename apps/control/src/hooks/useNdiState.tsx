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
  const signatureRef = useRef('')

  const setNdiState = useCallback((state: NdiRuntimeState) => {
    const signature = ndiStatusSignature(state)
    signatureRef.current = signature
    setNdiStateRaw(state)
  }, [])

  const mergeNdiState = useCallback((incoming: NdiRuntimeState) => {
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
  }, [setNdiState])

  useEffect(() => {
    fetchNdiState().then((response) => setNdiState(response.state)).catch(console.error)
  }, [setNdiState])

  useEffect(() => subscribeNdiState(mergeNdiState), [mergeNdiState])

  const value = useMemo(
    () => ({ ndiState, setNdiState, refreshNdiState }),
    [ndiState, setNdiState, refreshNdiState],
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
