import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Check, FileCheck, CalendarDays, ListOrdered, Save, Trash2, X } from 'lucide-react'
import {
  queueToAgendaItems,
  suggestUniqueAgendaName,
  type QueuedVerse,
  type ServiceAgendaSummary,
  type StageConfig,
  MAX_QUEUE_ITEMS,
} from '@verse-cast/shared'
import { useQueueExcerpts } from '../../hooks/useQueueExcerpts'
import { AgendaSaveDialog } from '../AgendaSaveDialog'
import { Tooltip } from '../Tooltip'
import { ContentIcon } from './ContentIcon'
import { useDialogs } from '../dialogs/DialogsProvider'

interface RundownStripProps {
  queue: QueuedVerse[]
  /** Éléments déjà envoyés, gardés en tête pour s'y retrouver et y revenir. */
  played: QueuedVerse[]
  /** Service joué, dont le déroulé est une copie. */
  serviceName: string | null
  onReport: () => void
  agendas: ServiceAgendaSummary[]
  selectedId: string | null
  stages: StageConfig[]
  busy: boolean
  onSelect: (item: QueuedVerse) => void
  onSelectPlayed: (item: QueuedVerse) => void
  onRemove: (id: string) => void
  onClear: () => void
  onReorder: (ids: string[]) => void
  onOpenAgendas: () => void
  onSaveAgenda: (name: string, items: ReturnType<typeof queueToAgendaItems>, note?: string) => Promise<void>
}


export function RundownStrip({
  queue,
  played,
  serviceName,
  onReport,
  agendas,
  selectedId,
  stages,
  busy,
  onSelect,
  onSelectPlayed,
  onRemove,
  onClear,
  onReorder,
  onOpenAgendas,
  onSaveAgenda,
}: RundownStripProps) {
  const [dragId, setDragId] = useState<string | null>(null)
  const [dropId, setDropId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const { confirm } = useDialogs()
  const excerpts = useQueueExcerpts(queue)
  const listRef = useRef<HTMLOListElement>(null)
  const nextId = queue[0]?.id

  // Les éléments déjà projetés s'accumulent en tête : la rangée du suivant reste en haut de la liste.
  useLayoutEffect(() => {
    const list = listRef.current
    const next = list?.querySelector('[data-next]')
    if (list && next) list.scrollTop += next.getBoundingClientRect().top - list.getBoundingClientRect().top - Number.parseFloat(getComputedStyle(list).paddingTop)
  }, [nextId])

  const detailOf = (item: QueuedVerse) =>
    [
      item.card ? (item.card.media ? 'Média' : 'Annonce') : item.song ? (item.dual ? 'Avec traduction' : '') : [item.translation, item.dual ? item.secondaryTranslation : ''].filter(Boolean).join(' + '),
      item.stageIds ? `vers ${stages.filter((stage) => item.stageIds!.includes(stage.id)).map((stage) => stage.name).join(', ') || 'toutes'}` : '',
      item.section ?? '',
    ]
      .filter(Boolean)
      .join(', ')

  function move(id: string, to: number) {
    const ids = queue.map((item) => item.id)
    const from = ids.indexOf(id)
    if (from < 0 || to < 0 || to >= ids.length || from === to) return
    ids.splice(from, 1)
    ids.splice(to, 0, id)
    onReorder(ids)
  }

  function handleKeyDown(event: KeyboardEvent, item: QueuedVerse, index: number) {
    if (event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault()
      move(item.id, index + (event.key === 'ArrowLeft' ? -1 : 1))
    } else if (event.key === 'Delete') {
      event.preventDefault()
      onRemove(item.id)
    }
  }

  return (
    <div className="rg-panel">
      <header className="rg-panel-head">
        <ListOrdered className="rg-icon-sm" aria-hidden="true" />
        <h2 className="rg-label">Déroulé</h2>
        <span className="rg-count">
          {queue.length} / {MAX_QUEUE_ITEMS}
        </span>
        {serviceName ? <span className="rg-hint rg-hint-optional rg-rundown-service">{serviceName}</span> : null}
        <span className="rg-spacer" />
        {serviceName ? (
          <button type="button" className="rg-btn rg-btn-quiet" data-tip="Enregistrer dans le service l’ordre, les ajouts et les retraits faits ici" disabled={busy} onClick={onReport}>
            <FileCheck className="rg-icon-sm" aria-hidden="true" />
            <span className="rg-optional">Reporter dans le service</span>
          </button>
        ) : null}
        <button type="button" className="rg-btn rg-btn-quiet" onClick={onOpenAgendas}>
          <CalendarDays className="rg-icon-sm" aria-hidden="true" />
          <span className="rg-optional">Charger un service</span>
        </button>
        <button
          type="button"
          className="rg-btn rg-btn-quiet"
          disabled={busy || (queue.length === 0 && played.length === 0)}
          onClick={() => setSaving(true)}
        >
          <Save className="rg-icon-sm" aria-hidden="true" />
          <span className="rg-optional">Enregistrer</span>
        </button>
        <button
          type="button"
          className="rg-btn rg-btn-quiet"
          disabled={busy || (queue.length === 0 && played.length === 0)}
          onClick={() => {
            const count = `${queue.length} élément${queue.length > 1 ? 's' : ''}`
            void confirm({ title: 'Vider le déroulé ?', message: `${count} à retirer. Les services enregistrés ne changent pas.`, confirmLabel: 'Vider', danger: true }).then((accepted) => accepted && onClear())
          }}
        >
          <Trash2 className="rg-icon-sm" aria-hidden="true" />
          <span className="rg-optional">Vider</span>
        </button>
      </header>

      {queue.length === 0 && played.length === 0 ? (
        <p className="rg-empty rg-rundown-empty">
          Le déroulé est vide. Ajoutez des versets ou des chants avec Q, ou chargez un service.
        </p>
      ) : (
        <ol ref={listRef} className="rg-rundown vc-scroll">
          {played.map((item) => (
            <li key={item.id} className="rg-cue-card" data-played>
              <button type="button" className="rg-cue-main" data-tip="Déjà projeté. Cliquez pour le remettre en aperçu." onClick={() => onSelectPlayed(item)}>
                <span className="rg-cue-number">
                  <Check className="rg-icon-sm" role="img" aria-label="Déjà projeté" />
                </span>
                <span className="rg-cue-top">
                  <ContentIcon song={Boolean(item.song)} card={item.card} />
                  <span className={item.song || item.card ? 'rg-cue-title' : 'rg-ref'}>{item.reference}</span>
                </span>
              </button>
            </li>
          ))}
          {queue.map((item, index) => (
            <li
              key={item.id}
              className="rg-cue-card"
              data-next={index === 0 || undefined}
              data-selected={selectedId === item.id || undefined}
              data-dragging={dragId === item.id || undefined}
              data-drop={dropId === item.id && dragId !== item.id ? true : undefined}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move'
                event.dataTransfer.setData('text/plain', item.reference)
                setDragId(item.id)
              }}
              onDragEnd={() => {
                setDragId(null)
                setDropId(null)
              }}
              onDragOver={(event) => {
                if (!dragId) return
                event.preventDefault()
                setDropId(item.id)
              }}
              onDrop={(event) => {
                event.preventDefault()
                if (dragId) move(dragId, index)
              }}
            >
              <button
                type="button"
                className="rg-cue-main"
                data-hot
                data-current={selectedId === item.id || undefined}
                data-tip="Mettre en aperçu. Alt+← ou → pour déplacer, Suppr pour retirer."
                onClick={() => onSelect(item)}
                onKeyDown={(event) => handleKeyDown(event, item, index)}
              >
                <span className="rg-cue-number">{index + 1}</span>
                <span className="rg-cue-top">
                  <ContentIcon song={Boolean(item.song)} card={item.card} />
                  <span className={item.song || item.card ? 'rg-cue-title' : 'rg-ref'}>{item.reference}</span>
                  {index === 0 ? <span className="rg-cue-next">Suivant</span> : null}
                </span>
                <span className="rg-cue-bottom">
                  {item.note ? <span className="rg-cue-note">{item.note}</span> : <span className="rg-cue-text">{excerpts[item.id] ?? ''}</span>}
                  <span className="rg-cue-meta">{detailOf(item)}</span>
                </span>
              </button>
              <Tooltip label="Retirer du déroulé" placement="top">
                <button
                  type="button"
                  className="rg-cue-remove"
                  aria-label={`Retirer ${item.reference} du déroulé`}
                  onClick={() => onRemove(item.id)}
                >
                  <X className="rg-icon-sm" />
                </button>
              </Tooltip>
            </li>
          ))}
        </ol>
      )}

      <AgendaSaveDialog
        open={saving}
        title="Enregistrer comme service"
        description="Le déroulé actuel devient un service réutilisable."
        initialName={suggestUniqueAgendaName('Service du culte', agendas)}
        confirmLabel="Enregistrer"
        busy={busy}
        onConfirm={(name, note) =>
          void onSaveAgenda(name, queueToAgendaItems([...played, ...queue]), note).then(() => setSaving(false))
        }
        onCancel={() => setSaving(false)}
      />
    </div>
  )
}
