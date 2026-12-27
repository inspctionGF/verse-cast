import { stageRole, type StageConfig, type StageDisplayState } from '@verse-cast/shared'

interface TargetBarProps {
  stages: StageConfig[]
  stageStates: Record<string, StageDisplayState>
  liveStageIds: string[]
  /** Sorties visées par le prochain envoi ; `null` : toutes. */
  targets: string[] | null
  onChange: (targets: string[] | null) => void
}

/** Sorties qui peuvent recevoir un texte : l'horloge ignore le programme. */
export const targetableStages = (stages: StageConfig[]) => stages.filter((stage) => stageRole(stage).id !== 'horloge')

export function toggleTarget(stages: StageConfig[], targets: string[] | null, id: string): string[] | null {
  const all = targetableStages(stages).map((stage) => stage.id)
  const current = targets ?? all
  const next = current.includes(id) ? current.filter((item) => item !== id) : all.filter((item) => item === id || current.includes(item))
  // Sans aucune cible, « Envoyer » ne ferait rien : la dernière reste choisie.
  if (next.length === 0) return targets
  return next.length === all.length ? null : next
}

const contentOf = (state: StageDisplayState | undefined, live: boolean) =>
  !live ? 'Coupée' : state?.mode === 'black' ? 'Écran noir' : state?.timer?.mode === 'board' ? 'Minuteur' : state?.mode === 'verse' ? (state.verses[0]?.reference ?? 'À l’antenne') : 'Vide'

/** Choix des écrans du prochain envoi. Les autres gardent leur contenu. */
export function TargetBar({ stages, stageStates, liveStageIds, targets, onChange }: TargetBarProps) {
  const choices = targetableStages(stages)
  return (
    <div className="rg-targets" role="group" aria-label="Écrans qui recevront l'envoi">
      <span className="rg-label">Envoyer vers</span>
      <button type="button" className="rg-target" aria-pressed={targets === null} data-tip="Toutes les sorties (0)" onClick={() => onChange(null)}>
        <strong>Toutes</strong>
      </button>
      {choices.map((stage, index) => {
        const live = liveStageIds.includes(stage.id)
        const state = stageStates[stage.id]
        return (
          <button
            key={stage.id}
            type="button"
            className="rg-target"
            aria-pressed={targets?.includes(stage.id) ?? false}
            data-included={targets === null || undefined}
            data-tally={(live && state?.mode === 'verse') || undefined}
            disabled={!live}
            data-tip={`${stage.name} seulement, ou en plus${index < 9 ? ` (${index + 1})` : ''}`}
            onClick={() => onChange(targets === null ? [stage.id] : toggleTarget(stages, targets, stage.id))}
          >
            <strong>{stage.name}</strong>
            <small>{contentOf(state, live)}</small>
          </button>
        )
      })}
    </div>
  )
}
