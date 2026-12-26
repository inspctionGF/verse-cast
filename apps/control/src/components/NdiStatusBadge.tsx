import { memo } from 'react'
import { useNdiState } from '../hooks/useNdiState'
import type { NdiRuntimeState } from '@verse-cast/shared'

export type NdiStatusVariant = 'loading' | 'off' | 'active' | 'waiting' | 'error'

export function getNdiStatusVariant(state: NdiRuntimeState | null): NdiStatusVariant {
  if (!state) return 'loading'
  if (!state.enabled) return 'off'
  if (state.running) return 'active'
  if (state.lastError) return 'error'
  return 'waiting'
}

export function ndiStatusLabel(state: NdiRuntimeState | null): string {
  switch (getNdiStatusVariant(state)) {
    case 'loading':
      return 'NDI…'
    case 'off':
      return 'NDI inactif'
    case 'active':
      return 'NDI actif'
    case 'waiting':
      return 'NDI en attente'
    case 'error':
      return 'NDI erreur'
  }
}

export function ndiStatusTitle(state: NdiRuntimeState | null): string {
  if (!state) {
    return 'État NDI en cours de chargement.'
  }
  if (!state.enabled) {
    return 'Sortie NDI désactivée. Activez-la dans Préférences → NDI.'
  }
  if (state.running) {
    return `Source « ${state.sourceName} » diffusée sur le réseau local.`
  }
  if (state.lastError) {
    return state.lastError
  }
  return 'NDI activé — en attente de VerseCast Desktop et de la fenêtre sortie.'
}

export const NdiStatusBadge = memo(function NdiStatusBadge() {
  const { ndiState } = useNdiState()
  const variant = getNdiStatusVariant(ndiState)

  return (
    <span
      className={`vc-ndi-pill vc-ndi-pill-compact vc-ndi-pill-${variant}`}
      data-tip={ndiStatusTitle(ndiState)}
      role="status"
      aria-live="polite"
    >
      <span className="vc-ndi-dot" aria-hidden="true" />
      <span className="vc-pill-label">{ndiStatusLabel(ndiState)}</span>
    </span>
  )
})
