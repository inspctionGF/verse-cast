import { useCallback, useState } from 'react'

const STORAGE_KEY = 'verse-cast:live-output-enabled'

function readStored(fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === '0') return false
    if (raw === '1') return true
  } catch {
    /* ignore */
  }
  return fallback
}

function writeStored(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0')
  } catch {
    /* ignore */
  }
}

export function useLiveOutputGate(defaultEnabled = true) {
  const [liveOutputEnabled, setLiveOutputEnabledState] = useState(() => readStored(defaultEnabled))

  const setLiveOutputEnabled = useCallback((next: boolean) => {
    setLiveOutputEnabledState(next)
    writeStored(next)
  }, [])

  const toggleLiveOutput = useCallback(() => {
    setLiveOutputEnabledState((value) => {
      const next = !value
      writeStored(next)
      return next
    })
  }, [])

  return { liveOutputEnabled, setLiveOutputEnabled, toggleLiveOutput }
}
