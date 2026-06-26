import { useRef, useState } from 'react'
import {
  Calendar,
  Download,
  FolderOpen,
  ListPlus,
  Play,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react'
import type { QueuedVerse, ServiceAgenda, ServiceAgendaSummary } from '@verse-cast/shared'
import { queueToAgendaItems, suggestUniqueAgendaName } from '@verse-cast/shared'
import { CollapsiblePane } from './CollapsiblePane'
import { AgendaSaveDialog } from './AgendaSaveDialog'
import { Tooltip } from './Tooltip'

interface AgendaPanelProps {
  agendas: ServiceAgendaSummary[]
  selectedAgenda: ServiceAgenda | null
  queue: QueuedVerse[]
  busy: boolean
  onRefresh: () => void
  onSelect: (id: string) => void
  onSaveNew: (name: string, items: ReturnType<typeof queueToAgendaItems>, description?: string) => Promise<void>
  onUpdate: (
    id: string,
    patch: { name?: string; description?: string; items?: ReturnType<typeof queueToAgendaItems> },
  ) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onLoad: (id: string) => Promise<void>
  onImport: (payload: unknown) => Promise<void>
  onExport: (agenda: ServiceAgenda) => void
}

type SaveMode = 'new-from-queue' | 'update-selected' | null

function formatAgendaDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function AgendaPanel({
  agendas,
  selectedAgenda,
  queue,
  busy,
  onRefresh,
  onSelect,
  onSaveNew,
  onUpdate,
  onDelete,
  onLoad,
  onImport,
  onExport,
}: AgendaPanelProps) {
  const importInputRef = useRef<HTMLInputElement>(null)
  const [saveMode, setSaveMode] = useState<SaveMode>(null)

  function openSaveNew() {
    setSaveMode('new-from-queue')
  }

  function openUpdateSelected() {
    if (!selectedAgenda) return
    setSaveMode('update-selected')
  }

  async function handleSaveConfirm(name: string, description?: string) {
    if (saveMode === 'new-from-queue') {
      await onSaveNew(name, queueToAgendaItems(queue), description)
    } else if (saveMode === 'update-selected' && selectedAgenda) {
      await onUpdate(selectedAgenda.id, {
        name,
        description,
        items: queueToAgendaItems(queue),
      })
    }
    setSaveMode(null)
  }

  function handleImportClick() {
    importInputRef.current?.click()
  }

  async function handleImportFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const payload = JSON.parse(text) as unknown
      await onImport(payload)
    } catch {
      window.alert('Impossible de lire ce fichier d\'agenda.')
    }
  }

  function handleDelete(id: string, name: string) {
    if (!window.confirm(`Supprimer l'agenda « ${name} » ?`)) return
    void onDelete(id)
  }

  const saveDialogOpen = saveMode != null
  const suggestedName =
    saveMode === 'update-selected' && selectedAgenda
      ? selectedAgenda.name
      : suggestUniqueAgendaName('Agenda du culte', agendas)

  return (
    <>
      <CollapsiblePane id="panel-agenda" className="vc-collapsible-subpane vc-agenda-pane">
        <CollapsiblePane.Header className="vc-collapsible-subpane-header vc-agenda-pane-header">
          <div className="vc-panel-title">
            <span className="vc-subpane-title-icon" aria-hidden="true">
              <Calendar className="h-3.5 w-3.5" strokeWidth={2} />
            </span>
            <span>Agendas ({agendas.length})</span>
          </div>
          <div className="vc-agenda-actions">
            <Tooltip label="Actualiser la liste">
              <button
                type="button"
                className="vc-btn vc-btn-ghost vc-btn-icon vc-agenda-action-btn"
                disabled={busy}
                onClick={onRefresh}
                aria-label="Actualiser les agendas"
              >
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
            </Tooltip>
            <Tooltip label="Importer un fichier .json">
              <button
                type="button"
                className="vc-btn vc-btn-ghost vc-agenda-action-btn"
                disabled={busy}
                onClick={handleImportClick}
              >
                <Upload className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                <span>Importer</span>
              </button>
            </Tooltip>
            <Tooltip label="Enregistrer la file actuelle comme nouvel agenda">
              <button
                type="button"
                className="vc-btn vc-btn-secondary vc-agenda-action-btn"
                disabled={busy || queue.length === 0}
                onClick={openSaveNew}
              >
                <ListPlus className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                <span>Enregistrer</span>
              </button>
            </Tooltip>
          </div>
        </CollapsiblePane.Header>

        <CollapsiblePane.Body className="vc-collapsible-subpane-body vc-agenda-pane-body">
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={(event) => void handleImportFile(event)}
          />

          {agendas.length === 0 ? (
            <p className="vc-agenda-empty">
              Aucun agenda enregistré. Préparez votre culte en ajoutant des versets à la file, puis
              cliquez sur Enregistrer.
            </p>
          ) : (
            <ul className="vc-agenda-list vc-scroll">
              {agendas.map((agenda) => {
                const selected = selectedAgenda?.id === agenda.id
                return (
                  <li
                    key={agenda.id}
                    className={`vc-agenda-row${selected ? ' vc-agenda-row-selected' : ''}`}
                  >
                    <button
                      type="button"
                      className="vc-agenda-row-main"
                      onClick={() => onSelect(agenda.id)}
                    >
                      <span className="vc-agenda-row-name">{agenda.name}</span>
                      <span className="vc-agenda-row-meta">
                        {agenda.itemCount} verset{agenda.itemCount > 1 ? 's' : ''} ·{' '}
                        {formatAgendaDate(agenda.updatedAt)}
                      </span>
                      {agenda.description ? (
                        <span className="vc-agenda-row-note">{agenda.description}</span>
                      ) : null}
                    </button>
                    <div className="vc-agenda-row-actions">
                      <Tooltip label="Charger dans la file">
                        <button
                          type="button"
                          className="vc-btn vc-btn-ghost vc-btn-icon"
                          disabled={busy || agenda.itemCount === 0}
                          aria-label={`Charger ${agenda.name}`}
                          onClick={() => void onLoad(agenda.id)}
                        >
                          <Play className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                      </Tooltip>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}

          {selectedAgenda ? (
            <section className="vc-agenda-detail">
              <div className="vc-agenda-detail-header">
                <div>
                  <h3 className="vc-agenda-detail-title">{selectedAgenda.name}</h3>
                  {selectedAgenda.description ? (
                    <p className="vc-agenda-detail-note">{selectedAgenda.description}</p>
                  ) : null}
                </div>
                <div className="vc-agenda-detail-actions">
                  <Tooltip label="Charger dans la file d'attente">
                    <button
                      type="button"
                      className="vc-btn vc-btn-secondary vc-agenda-detail-action-btn"
                      disabled={busy || selectedAgenda.items.length === 0}
                      onClick={() => void onLoad(selectedAgenda.id)}
                      aria-label="Charger dans la file d'attente"
                    >
                      <FolderOpen className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                    </button>
                  </Tooltip>
                  <Tooltip label="Remplacer par la file actuelle">
                    <button
                      type="button"
                      className="vc-btn vc-btn-ghost vc-agenda-detail-action-btn"
                      disabled={busy || queue.length === 0}
                      onClick={openUpdateSelected}
                      aria-label="Remplacer par la file actuelle"
                    >
                      <RefreshCw className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                    </button>
                  </Tooltip>
                  <Tooltip label="Exporter en fichier .json">
                    <button
                      type="button"
                      className="vc-btn vc-btn-ghost vc-agenda-detail-action-btn"
                      disabled={busy}
                      onClick={() => onExport(selectedAgenda)}
                      aria-label="Exporter en fichier JSON"
                    >
                      <Download className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                    </button>
                  </Tooltip>
                  <Tooltip label="Supprimer cet agenda">
                    <button
                      type="button"
                      className="vc-btn vc-btn-ghost vc-agenda-detail-action-btn"
                      disabled={busy}
                      onClick={() => handleDelete(selectedAgenda.id, selectedAgenda.name)}
                      aria-label="Supprimer cet agenda"
                    >
                      <Trash2 className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                    </button>
                  </Tooltip>
                </div>
              </div>

              {selectedAgenda.items.length === 0 ? (
                <p className="vc-agenda-detail-empty">Cet agenda ne contient aucun verset.</p>
              ) : (
                <ol className="vc-agenda-items vc-scroll">
                  {selectedAgenda.items.map((item, index) => (
                    <li key={`${item.reference}-${index}`} className="vc-agenda-item">
                      <span className="vc-agenda-item-index">{index + 1}.</span>
                      <div className="vc-agenda-item-body">
                        <span className="vc-ref">{item.reference}</span>
                        <span className="vc-agenda-item-translation">
                          {item.translation}
                          {item.dual && item.secondaryTranslation
                            ? ` + ${item.secondaryTranslation}`
                            : ''}
                        </span>
                        {item.note ? <span className="vc-agenda-item-note">{item.note}</span> : null}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          ) : null}
        </CollapsiblePane.Body>
      </CollapsiblePane>

      <AgendaSaveDialog
        open={saveDialogOpen}
        title={saveMode === 'update-selected' ? 'Mettre à jour l\'agenda' : 'Enregistrer l\'agenda'}
        description={
          saveMode === 'update-selected'
            ? 'La file d\'attente actuelle remplacera le contenu de cet agenda.'
            : 'Enregistrez la file d\'attente actuelle pour préparer un culte à l\'avance.'
        }
        initialName={suggestedName}
        initialNote={saveMode === 'update-selected' ? selectedAgenda?.description ?? '' : ''}
        confirmLabel={saveMode === 'update-selected' ? 'Mettre à jour' : 'Enregistrer'}
        busy={busy}
        onConfirm={(name, description) => void handleSaveConfirm(name, description)}
        onCancel={() => setSaveMode(null)}
      />
    </>
  )
}
