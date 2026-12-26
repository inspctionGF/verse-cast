import { stageRole, type StageConfig } from '@verse-cast/shared'

interface TimerTargetsProps {
  stages: StageConfig[]
  liveStageIds: string[]
  /** Écrans que le minuteur occupe en ce moment. */
  onAir: string[]
  onChange: (onAir: string[]) => void
}

/** Met le minuteur en plein écran sur une sortie, à la place de son contenu. Un nouveau clic le retire. */
export function TimerTargets({ stages, liveStageIds, onAir, onChange }: TimerTargetsProps) {
  return (
    <div className="rg-targets rg-timer-targets" role="group" aria-label="Envoyer le minuteur à l'écran">
      <span className="rg-label">Envoyer à</span>
      {stages.map((stage) => {
        const always = stageRole(stage).id === 'horloge'
        const shown = always || onAir.includes(stage.id)
        const live = liveStageIds.includes(stage.id)
        return (
          <button
            key={stage.id}
            type="button"
            className="rg-target"
            data-program={(shown && live) || undefined}
            aria-pressed={shown}
            disabled={always || !live}
            data-tip={always ? 'Cette sortie montre toujours le minuteur' : shown ? `Retirer le minuteur de ${stage.name}` : `Afficher le minuteur sur ${stage.name}`}
            onClick={() => onChange(shown ? onAir.filter((id) => id !== stage.id) : [...onAir, stage.id])}
          >
            <strong>{stage.name}</strong>
            <small>{!live ? 'Coupée' : always ? 'Toujours' : shown ? 'À l’écran' : ''}</small>
          </button>
        )
      })}
      <button type="button" className="rg-target" disabled={onAir.length === 0} onClick={() => onChange([])}>
        Retirer partout
      </button>
    </div>
  )
}
