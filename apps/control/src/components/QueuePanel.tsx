import { useState } from 'react'
import { GripVertical, ListOrdered, SkipForward, Trash2 } from 'lucide-react'
import type { QueuedVerse } from '@verse-cast/shared'
import { CollapsiblePane } from './CollapsiblePane'
import { useDialogs } from './dialogs/DialogsProvider'

interface QueuePanelProps {
  queue: QueuedVerse[]
  selectedId?: string | null
  onSelect: (item: QueuedVerse) => void
  onNext: () => void
  onRemove: (id: string) => void
  onClear: () => void
  onReorder: (ids: string[]) => void
  busy: boolean
}

export function QueuePanel({
  queue,
  selectedId = null,
  onSelect,
  onNext,
  onRemove,
  onClear,
  onReorder,
  busy,
}: QueuePanelProps) {
  const [dragId, setDragId] = useState<string | null>(null)
  const { confirm } = useDialogs()

  function handleDrop(targetId: string) {
    if (!dragId || dragId === targetId) return
    const ids = queue.map((item) => item.id)
    const from = ids.indexOf(dragId)
    const to = ids.indexOf(targetId)
    if (from < 0 || to < 0) return
    ids.splice(from, 1)
    ids.splice(to, 0, dragId)
    onReorder(ids)
    setDragId(null)
  }

  async function handleClear() {
    if (queue.length === 0) return
    if (await confirm({ title: 'Vider le déroulé ?', confirmLabel: 'Vider', danger: true })) onClear()
  }

  return (
    <CollapsiblePane id="panel-queue" className="vc-collapsible-subpane vc-queue-pane">
      <CollapsiblePane.Header className="vc-collapsible-subpane-header vc-queue-pane-header">
        <div className="vc-panel-title">
          <span className="vc-subpane-title-icon" aria-hidden="true">
            <ListOrdered className="h-3.5 w-3.5" strokeWidth={2} />
          </span>
          <span>File ({queue.length}/20)</span>
        </div>
        <div className="vc-queue-actions">
          <button
            type="button"
            onClick={() => void handleClear()}
            disabled={busy || queue.length === 0}
            className="vc-btn vc-btn-ghost vc-queue-action-btn"
          >
            <Trash2 className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            <span>Vider</span>
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={busy || queue.length === 0}
            data-tip="Verset suivant, retire le premier de la file (N ou Espace)"
            className="vc-btn vc-btn-secondary vc-queue-action-btn"
          >
            <SkipForward className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            <span>Suivant</span>
          </button>
        </div>
      </CollapsiblePane.Header>

      <CollapsiblePane.Body className="vc-collapsible-subpane-body vc-queue-pane-body">
        {queue.length === 0 ? (
          <p className="vc-queue-empty">Aucun verset en attente.</p>
        ) : (
          <ul className="vc-queue-list vc-scroll">
            {queue.map((item, index) => (
              <li
                key={item.id}
                draggable
                onDragStart={() => setDragId(item.id)}
                onDragEnd={() => setDragId(null)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => handleDrop(item.id)}
                className={`vc-queue-row${dragId === item.id ? ' vc-queue-row-dragging' : ''}${
                  selectedId === item.id ? ' vc-queue-row-selected' : ''
                }`}
              >
                <GripVertical className="vc-queue-drag-handle h-4 w-4" strokeWidth={2} aria-hidden="true" />
                <button
                  type="button"
                  className="vc-queue-row-main"
                  onClick={() => onSelect(item)}
                  data-tip="Afficher ce verset (reste dans la file)"
                >
                  <span className="vc-queue-row-index">{index + 1}</span>
                  <span className="vc-ref">{item.reference}</span>
                  {item.dual && item.secondaryTranslation ? ` + ${item.secondaryTranslation}` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => onRemove(item.id)}
                  className="vc-queue-row-remove shrink-0"
                  data-tip="Retirer de la file"
                  aria-label={`Retirer ${item.reference} de la file`}
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </CollapsiblePane.Body>
    </CollapsiblePane>
  )
}
