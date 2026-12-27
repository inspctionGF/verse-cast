import { ChevronsRight, Scissors, Send, Shuffle } from 'lucide-react'
import type { DisplayTransition } from '@verse-cast/shared'

interface TakeBlockProps {
  transition: DisplayTransition
  busy: boolean
  canTake: boolean
  canNext: boolean
  nextReference: string | null
  onTransitionChange: (transition: DisplayTransition) => void
  onTake: () => void
  onNext: () => void
}

const TRANSITIONS = [
  { id: 'cut', label: 'Coupe', key: 'C', icon: Scissors },
  { id: 'fade', label: 'Fondu', key: 'F', icon: Shuffle },
] as const

export function TakeBlock({
  transition,
  busy,
  canTake,
  canNext,
  nextReference,
  onTransitionChange,
  onTake,
  onNext,
}: TakeBlockProps) {
  return (
    <div className="rg-take" role="group" aria-label="Envoi au programme">
      <button
        type="button"
        className="rg-take-main"
        data-tour="take"
        data-busy={busy || undefined}
        disabled={!canTake}
        onClick={onTake}
      >
        <Send className="rg-icon-lg" aria-hidden="true" />
        <span>Envoyer</span>
        <kbd>Entrée</kbd>
      </button>
      <div className="rg-segment" role="group" aria-label="Transition">
        {TRANSITIONS.map(({ id, label, key, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={transition === id}
            data-tip={`${label} (${key})`}
            onClick={() => onTransitionChange(id)}
          >
            <Icon className="rg-icon-sm" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="rg-take-next"
        disabled={!canNext}
        data-tip="Avancer dans le chant, puis dans le déroulé (N ou Espace)"
        onClick={onNext}
      >
        <span className="rg-take-next-label">
          <ChevronsRight className="rg-icon-sm" aria-hidden="true" />
          Suivant
        </span>
        <span className="rg-ref">{nextReference ?? 'Déroulé vide'}</span>
      </button>
    </div>
  )
}
