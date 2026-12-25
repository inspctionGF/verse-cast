import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import { songCuesMatch, type AgendaVerseItem, type ServiceAgenda } from '@verse-cast/shared'
import { ContentIcon } from './regie/ContentIcon'

interface AgendaItemsProps {
  agenda: ServiceAgenda
  /** Chants cités par l'agenda mais absents de la bibliothèque. */
  missingSongs: string[]
  /** Élément en aperçu, prêt à être ajouté ; un passage donne un élément par écran. */
  candidates: AgendaVerseItem[]
  busy: boolean
  onPreview: (item: AgendaVerseItem) => void
  onChange: (items: AgendaVerseItem[]) => void
}

/** Contenu d'un agenda : versets et chants se préparent ici sans toucher au déroulé en cours. */
export function AgendaItems({ agenda, missingSongs, candidates, busy, onPreview, onChange }: AgendaItemsProps) {
  const { items } = agenda
  const fresh = candidates.filter(
    (candidate) =>
      !items.some((item) =>
        item.song || candidate.song
          ? songCuesMatch(item.song, candidate.song)
          : item.reference === candidate.reference && item.translation === candidate.translation,
      ),
  )
  const [first] = candidates
  const label = !first
    ? 'Mettez un élément en aperçu pour l’ajouter'
    : fresh.length === 0
      ? `${candidates.length > 1 ? 'Le passage' : first.reference} est déjà ici`
      : candidates.length > 1
        ? `Ajouter le passage (${fresh.length} écran${fresh.length > 1 ? 's' : ''})`
        : `Ajouter ${first.reference}`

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
        disabled={busy || fresh.length === 0}
        onClick={() => onChange([...items, ...fresh])}
      >
        <Plus className="rg-icon-sm" aria-hidden="true" />
        <span>{label}</span>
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
