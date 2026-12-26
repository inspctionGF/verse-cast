import { useSyncExternalStore } from 'react'

const KEY = 'verse-cast:updates-auto-download'

function read(): boolean {
  try {
    const value = localStorage.getItem(KEY)
    if (value === '1') return true
    if (value === '0') return false
  } catch {
    /* localStorage indisponible */
  }
  return true
}

let enabled = read()
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Téléchargement des mises à jour en arrière-plan, réglé dans les Préférences. */
export function useAutoDownloadUpdates() {
  const autoDownload = useSyncExternalStore(subscribe, () => enabled)
  return {
    autoDownload,
    setAutoDownload(next: boolean) {
      try {
        localStorage.setItem(KEY, next ? '1' : '0')
      } catch {
        /* localStorage indisponible */
      }
      enabled = next
      listeners.forEach((listener) => listener())
    },
  }
}
