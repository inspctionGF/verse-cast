import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import { songCuesMatch, type AgendaVerseItem, type ServiceAgenda } from '@verse-cast/shared'
import { ContentIcon } from './regie/ContentIcon'

interface AgendaItemsProps {
  agenda: ServiceAgenda
  /** Chants cités par l'agenda mais absents de la bibliothèque. */
  missingSongs: string[]
  /** Élément en aperçu, prêt à être ajouté. */
  candidate: AgendaVerseItem | null
  busy: boolean
  onPreview: (item: AgendaVerseItem) => void
  onChange: (items: AgendaVerseItem[]) => void
}

/** Contenu d'un agenda : versets et chants se préparent ici sans toucher au déroulé en cours. */
export function AgendaItems({ agenda, missingSongs, candidate, busy, onPreview, onChange }: AgendaItemsProps) {
  const { items } = agenda
  const present =
    candidate !== null &&
    items.some((item) =>
      item.song || candidate.song
        ? songCuesMatch(item.song, candidate.song)
        : item.reference === candidate.reference && item.translation === candidate.translation,
    )

  const move = (index: number, step: 1 | -1) => {
    const next = [...items]
    next.splice(index + step, 0, ...next.splice(index, 1))
    onChange(next)
  }

  return (
    <>
      <button
        type="button"
        className="rg-btn rg-agenda-add"
        disabled={busy || !candidate || present}
        onClick={() => candidate && onChange([...items, candidate])}
      >
        <Plus className="rg-icon-sm" aria-hidden="true" />
        <span>
          {!candidate ? 'Mettez un élément en aperçu pour l’ajouter' : present ? `${candidate.reference} est déjà ici` : `Ajouter ${candidate.reference}`}
        </span>
      </button>
      {items.length === 0 ? (
        <p className="vc-agenda-detail-empty">Cet agenda est vide.</p>
      ) : (
        <ol className="rg-agenda-items">
          {items.map((item, index) => {
            const missing = Boolean(item.song && missingSongs.includes(item.song.id))
            return (
              <li key={`${item.reference}-${index}`}>
                <button type="button" className="rg-row rg-row-icon" disabled={missing} title="Mettre en aperçu" onClick={() => onPreview(item)}>
                  <ContentIcon song={Boolean(item.song)} />
                  <span className="rg-row-title">{item.reference}</span>
                  <span className="rg-row-meta">
                    {missing ? 'Supprimé' : item.song ? '' : [item.translation, item.dual ? item.secondaryTranslation : ''].filter(Boolean).join(' + ')}
                  </span>
                </button>
                <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label={`Monter ${item.reference}`} disabled={busy || index === 0} onClick={() => move(index, -1)}>
                  <ArrowUp className="rg-icon-sm" />
                </button>
                <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label={`Descendre ${item.reference}`} disabled={busy || index === items.length - 1} onClick={() => move(index, 1)}>
                  <ArrowDown className="rg-icon-sm" />
                </button>
                <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label={`Retirer ${item.reference} de l'agenda`} disabled={busy} onClick={() => onChange(items.filter((_, at) => at !== index))}>
                  <X className="rg-icon-sm" />
                </button>
              </li>
            )
          })}
        </ol>
      )}
    </>
  )
}
