import type { NdiRuntimeState } from '@verse-cast/shared'

type NdiListener = (state: NdiRuntimeState) => void

const listeners = new Set<NdiListener>()

export function subscribeNdiState(listener: NdiListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function emitNdiState(state: NdiRuntimeState): void {
  for (const listener of listeners) {
    listener(state)
  }
}
