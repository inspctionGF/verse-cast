import { ArrowLeftRight, Eye, ListPlus, Radio, RotateCcw } from 'lucide-react'
import { Tooltip } from './Tooltip'
import { useShakeClass } from '../hooks/useShakeClass'

interface ActionBarProps {
  onQueue: () => void
  onReset: () => void
  onFlip: () => void
  canQueue: boolean
  busy: boolean
  liveOutputEnabled: boolean
  onToggleLiveOutput: () => void
  liveStageCount?: number
  queueShakeToken?: number
}

export function ActionBar({
  onQueue,
  onReset,
  onFlip,
  canQueue,
  busy,
  liveOutputEnabled,
  onToggleLiveOutput,
  liveStageCount = 0,
  queueShakeToken,
}: ActionBarProps) {
  const queueShakeClass = useShakeClass(queueShakeToken)

  return (
    <div className="vc-action-rail">
      <div className="vc-action-group">
        <Tooltip
          label={
            liveOutputEnabled
              ? 'Mode direct — chaque clic est diffusé au Programme.\nCliquer pour revenir en mode studio.'
              : 'Mode studio — les clics préparent l\'Aperçu, rien n\'est diffusé.\nCliquer pour passer en mode direct.'
          }
        >
          <button
            type="button"
            onClick={onToggleLiveOutput}
            aria-pressed={liveOutputEnabled}
            aria-label={liveOutputEnabled ? 'Revenir en mode studio' : 'Passer en mode direct'}
            className={`vc-btn vc-btn-toolbar vc-live-global-toggle${
              liveOutputEnabled ? ' vc-live-global-toggle-on' : ' vc-live-global-toggle-off'
            }`}
          >
            {liveOutputEnabled ? (
              <Radio className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            ) : (
              <Eye className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            )}
            <span className="vc-live-global-label">
              {liveOutputEnabled ? 'Direct' : 'Studio'}
              {liveOutputEnabled && liveStageCount > 0 ? (
                <span className="vc-live-global-count">({liveStageCount})</span>
              ) : null}
            </span>
          </button>
        </Tooltip>

        <Tooltip label="Ajouter à la file (Q)">
          <button
            type="button"
            onClick={onQueue}
            disabled={!canQueue || busy}
            aria-label="Ajouter à la file"
            className={`vc-btn vc-btn-secondary vc-btn-toolbar vc-btn-icon vc-queue-add-btn ${queueShakeClass}`.trim()}
          >
            <ListPlus className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
          </button>
        </Tooltip>
      </div>

      <div className="vc-action-divider" aria-hidden="true" />

      <div className="vc-action-group">
        <Tooltip label="Basculer verset / noir / vide">
          <button
            type="button"
            onClick={onFlip}
            disabled={busy}
            aria-label="Basculer"
            className="vc-btn vc-btn-ghost vc-btn-toolbar vc-btn-icon"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
          </button>
        </Tooltip>

        <Tooltip label="Effacer l'affichage">
          <button
            type="button"
            onClick={onReset}
            disabled={busy}
            aria-label="Effacer l'affichage"
            className="vc-btn vc-btn-ghost vc-btn-toolbar vc-btn-icon"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
          </button>
        </Tooltip>
      </div>
    </div>
  )
}
