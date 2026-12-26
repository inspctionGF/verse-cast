import { MonitorPlay, Table2 } from 'lucide-react'
import type { StageConfig, StageDisplayState } from '@verse-cast/shared'
import { PreviewStage } from '../PreviewStage'
import { Tooltip } from '../Tooltip'
import { Switch } from './Switch'

interface MultiviewProps {
  stages: StageConfig[]
  stageStates: Record<string, StageDisplayState>
  liveStageIds: string[]
  previewStageId: string
  onSelectStage: (stageId: string) => void
  onToggleLive: (stageId: string, enabled: boolean) => void
  onOpenRouting: () => void
}

export function Multiview({
  stages,
  stageStates,
  liveStageIds,
  previewStageId,
  onSelectStage,
  onToggleLive,
  onOpenRouting,
}: MultiviewProps) {
  return (
    <div className="rg-panel rg-multiview">
      <header className="rg-panel-head">
        <MonitorPlay className="rg-icon-sm" aria-hidden="true" />
        <h2 className="rg-label">Sorties</h2>
        <span className="rg-count">
          {liveStageIds.length} / {stages.length}
        </span>
        <span className="rg-spacer" />
        <Tooltip label="Ouvrir le routage des sorties">
          <button
            type="button"
            className="rg-btn rg-btn-icon rg-btn-quiet"
            aria-label="Ouvrir le routage des sorties"
            onClick={onOpenRouting}
          >
            <Table2 className="rg-icon-sm" />
          </button>
        </Tooltip>
      </header>
      <ul className="rg-tiles vc-scroll">
        {stages.map((stage) => {
          const live = stage.enabled && liveStageIds.includes(stage.id)
          const state = stageStates[stage.id]
          return (
            <li
              key={stage.id}
              className="rg-tile"
              data-live={live || undefined}
              data-tally={(live && state?.mode === 'verse') || undefined}
              data-selected={stage.id === previewStageId || undefined}
            >
              <button
                type="button"
                className="rg-tile-screen"
                aria-pressed={stage.id === previewStageId}
                aria-label={`Suivre ${stage.name} dans les moniteurs`}
                data-tip="Suivre cette sortie dans les moniteurs"
                onClick={() => onSelectStage(stage.id)}
              >
                {state ? <PreviewStage state={state} /> : null}
                {live ? null : <span className="rg-tile-off">Désactivée</span>}
              </button>
              <div className="rg-tile-foot">
                <span data-tip={stage.name}>{stage.name}</span>
                <Switch
                  tone="program"
                  checked={live}
                  label={`Diffuser sur ${stage.name}`}
                  onChange={(enabled) => onToggleLive(stage.id, enabled)}
                />
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
