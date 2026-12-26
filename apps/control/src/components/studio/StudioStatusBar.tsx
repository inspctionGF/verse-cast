import { useEffect, useState } from 'react'
import { Cable, Clock3, Keyboard, Languages, LayoutDashboard, MonitorPlay, Unplug } from 'lucide-react'
import type { StageConfig } from '@verse-cast/shared'
import { useStudioLayoutActions } from '../../contexts/StudioLayoutContext'
import { useNdiState } from '../../hooks/useNdiState'
import { formatRelativeTime } from '../../lib/companion-verse-utils'
import { ndiStatusLabel, ndiStatusTitle } from '../NdiStatusBadge'
import { Tooltip } from '../Tooltip'

interface StudioStatusBarProps {
  connected: boolean
  stages: StageConfig[]
  liveStageIds: string[]
  translation: string
  lastSentAt: number | null
  onShowShortcuts: () => void
}

const REFRESH_MS = 30_000

export function StudioStatusBar({
  connected,
  stages,
  liveStageIds,
  translation,
  lastSentAt,
  onShowShortcuts,
}: StudioStatusBarProps) {
  const { resetLayout } = useStudioLayoutActions()
  const { ndiStates } = useNdiState()
  const [, refresh] = useState(0)
  const ConnectionIcon = connected ? Cable : Unplug

  useEffect(() => {
    const timer = window.setInterval(() => refresh((value) => value + 1), REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <footer className="rg-status" aria-label="Barre d'état">
      <span className={`rg-status-item${connected ? '' : ' rg-status-error'}`} role="status">
        <ConnectionIcon className="rg-icon-sm" aria-hidden="true" />
        {connected ? 'Serveur connecté' : 'Serveur hors ligne'}
      </span>
      <span className="rg-status-item">
        <MonitorPlay className="rg-icon-sm" aria-hidden="true" />
        {liveStageIds.length}/{stages.length} sorties actives
      </span>
      {stages.map((stage) => {
        const ndi = ndiStates[stage.id] ?? null
        const fps = ndi?.running && ndi.telemetry ? ` · ${Math.round(ndi.telemetry.sendFps)} i/s` : ''
        return (
          <span
            key={stage.id}
            className={`rg-status-item rg-status-optional${ndi?.running ? ' rg-status-signal' : ''}${
              ndi?.enabled && ndi.lastError ? ' rg-status-error' : ''
            }`}
            data-tip={ndiStatusTitle(ndi)}
          >
            {stage.name} : {ndiStatusLabel(ndi)}
            {fps}
          </span>
        )
      })}
      <span className="rg-status-item rg-status-optional">
        <Languages className="rg-icon-sm" aria-hidden="true" />
        {translation}
      </span>
      {lastSentAt ? (
        <span className="rg-status-item rg-status-optional">
          <Clock3 className="rg-icon-sm" aria-hidden="true" />
          Dernier envoi : {formatRelativeTime(lastSentAt).toLowerCase()}
        </span>
      ) : null}
      <span className="rg-spacer" />
      <button type="button" className="rg-status-btn" onClick={onShowShortcuts}>
        <Keyboard className="rg-icon-sm" aria-hidden="true" />
        Raccourcis
        <kbd>?</kbd>
      </button>
      <Tooltip label="Réinitialiser la disposition" placement="top">
        <button
          type="button"
          className="rg-status-btn"
          aria-label="Réinitialiser la disposition des panneaux"
          onClick={resetLayout}
        >
          <LayoutDashboard className="rg-icon-sm" />
        </button>
      </Tooltip>
    </footer>
  )
}
