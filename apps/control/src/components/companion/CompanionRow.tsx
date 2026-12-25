import type { ReactNode } from 'react'
import { ListPlus } from 'lucide-react'
import { ContentIcon } from '../regie/ContentIcon'

interface CompanionRowProps {
  title?: string
  text?: string
  isSong?: boolean
  /** Repère à gauche : numéro d'ordre, sinon l'icône du contenu. */
  mark?: ReactNode
  state?: 'program' | 'preview'
  disabled: boolean
  onPick: () => void
  /** Ajoute au déroulé sans rien projeter. */
  onQueue?: () => void
  /** Action propre à la liste, à droite. */
  action?: ReactNode
}

/** Ligne pleine largeur : facile à viser du pouce, sans regarder longtemps. */
export function CompanionRow({ title, text, isSong = false, mark, state, disabled, onPick, onQueue, action }: CompanionRowProps) {
  return (
    <li className="cp-row" data-state={state}>
      <button type="button" disabled={disabled} onClick={onPick}>
        <span className="cp-row-mark">{mark ?? <ContentIcon song={isSong} />}</span>
        <span>
          {title ? <strong>{title}</strong> : null}
          {text ? <small data-reading={!title || undefined}>{text}</small> : null}
          {state ? <em>{state === 'program' ? 'À l’antenne' : 'En aperçu'}</em> : null}
        </span>
      </button>
      {onQueue ? (
        <button type="button" disabled={disabled} aria-label={`Ajouter ${title ?? `le verset ${String(mark)}`} au déroulé`} onClick={onQueue}>
          <ListPlus className="rg-icon-lg" aria-hidden="true" />
        </button>
      ) : null}
      {action}
    </li>
  )
}
