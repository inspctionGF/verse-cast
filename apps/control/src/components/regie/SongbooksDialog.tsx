import { useEffect, useRef, useState, type FormEvent } from 'react'
import { FolderPlus, ListPlus, Pencil, Trash2, X } from 'lucide-react'
import type { Songbook, SongbookInput } from '@verse-cast/shared'
import { useDialogs } from '../dialogs/DialogsProvider'

interface SongbooksDialogProps {
  songbooks: Songbook[]
  activeId: string | null
  busy: boolean
  onSelect: (id: string | null) => void
  onCreate: (input: SongbookInput) => Promise<Songbook>
  onUpdate: (id: string, input: SongbookInput) => Promise<Songbook>
  onDelete: (id: string) => Promise<void>
  onAddSongs: (id: string) => void
  onImport: () => void
  onClose: () => void
}

const EMPTY = { name: '', abbreviation: '', description: '' }

export function SongbooksDialog({
  songbooks,
  activeId,
  busy,
  onSelect,
  onCreate,
  onUpdate,
  onDelete,
  onAddSongs,
  onImport,
  onClose,
}: SongbooksDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const { confirm } = useDialogs()
  const [form, setForm] = useState(EMPTY)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])

  const act = async (action: () => Promise<void>) => {
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      await action()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Action impossible.')
    } finally {
      setSaving(false)
    }
  }

  const create = (event: FormEvent) => {
    event.preventDefault()
    void act(async () => {
      await onCreate({ name: form.name, abbreviation: form.abbreviation || undefined, description: form.description || undefined })
      setForm(EMPTY)
    })
  }

  const saveEdit = (event: FormEvent) => {
    event.preventDefault()
    if (!editingId) return
    void act(async () => {
      await onUpdate(editingId, {
        name: editForm.name,
        abbreviation: editForm.abbreviation || undefined,
        description: editForm.description || undefined,
      })
      setEditingId(null)
    })
  }

  const remove = (songbook: Songbook) =>
    void confirm({
      title: `Supprimer « ${songbook.name} » ?`,
      message: 'Les chants restent dans la bibliothèque.',
      confirmLabel: 'Supprimer',
      danger: true,
    }).then((accepted) => accepted && void act(() => onDelete(songbook.id)))

  return (
    <dialog ref={ref} className="rg-dialog rg-songbook-dialog" aria-labelledby="rg-songbooks-title" onClose={onClose}>
      <div className="rg-dialog-body">
        <header>
          <h2 id="rg-songbooks-title">Recueils</h2>
          <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label="Fermer" onClick={() => ref.current?.close()}>
            <X className="rg-icon" />
          </button>
        </header>

        <form className="rg-songbook-form" onSubmit={create}>
          <div className="rg-songbook-form-row">
            <input
              value={form.name}
              placeholder="Nom du nouveau recueil"
              aria-label="Nom du nouveau recueil"
              maxLength={200}
              required
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
            <input
              value={form.abbreviation}
              placeholder="Abréviation"
              aria-label="Abréviation du nouveau recueil"
              maxLength={20}
              onChange={(event) => setForm({ ...form, abbreviation: event.target.value })}
            />
            <button type="submit" className="rg-btn" disabled={busy || saving}>
              <FolderPlus className="rg-icon-sm" aria-hidden="true" />
              Créer
            </button>
          </div>
          <input
            value={form.description}
            placeholder="Description (facultatif)"
            aria-label="Description du nouveau recueil"
            maxLength={500}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
          />
        </form>

        {error ? <p className="rg-error-text">{error}</p> : null}

        {songbooks.length === 0 ? (
          <p className="rg-empty">Aucun recueil. Créez-en un ou reprenez ceux du catalogue.</p>
        ) : (
          <ul className="rg-songbook-list vc-scroll">
            {songbooks.map((songbook) => (
              <li key={songbook.id} className="rg-songbook-row" data-active={activeId === songbook.id || undefined}>
                {editingId === songbook.id ? (
                  <form className="rg-songbook-form rg-songbook-edit" onSubmit={saveEdit}>
                    <div className="rg-songbook-form-row">
                      <input
                        value={editForm.name}
                        aria-label="Nom du recueil"
                        maxLength={200}
                        required
                        onChange={(event) => setEditForm({ ...editForm, name: event.target.value })}
                      />
                      <input
                        value={editForm.abbreviation}
                        placeholder="Abréviation"
                        aria-label="Abréviation"
                        maxLength={20}
                        onChange={(event) => setEditForm({ ...editForm, abbreviation: event.target.value })}
                      />
                      <button type="submit" className="rg-btn" disabled={busy || saving}>
                        Enregistrer
                      </button>
                      <button type="button" className="rg-btn rg-btn-quiet" onClick={() => setEditingId(null)}>
                        Annuler
                      </button>
                    </div>
                    <input
                      value={editForm.description}
                      placeholder="Description (facultatif)"
                      aria-label="Description"
                      maxLength={500}
                      onChange={(event) => setEditForm({ ...editForm, description: event.target.value })}
                    />
                  </form>
                ) : (
                  <>
                    <div className="rg-songbook-info">
                      <strong>{songbook.name}</strong>
                      <span className="rg-songbook-meta">
                        {[
                          songbook.abbreviation,
                          `${songbook.songCount} chant${songbook.songCount > 1 ? 's' : ''}`,
                          songbook.source === 'catalog' ? 'Catalogue' : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                      {songbook.description ? <small>{songbook.description}</small> : null}
                    </div>
                    <div className="rg-songbook-actions">
                      <button
                        type="button"
                        className="rg-btn"
                        disabled={busy || saving}
                        onClick={() => {
                          onSelect(songbook.id)
                          ref.current?.close()
                        }}
                      >
                        Ouvrir
                      </button>
                      <button
                        type="button"
                        className="rg-btn rg-btn-icon"
                        data-tip="Ajouter des chants"
                        aria-label={`Ajouter des chants à ${songbook.name}`}
                        disabled={busy || saving}
                        onClick={() => onAddSongs(songbook.id)}
                      >
                        <ListPlus className="rg-icon-sm" />
                      </button>
                      <button
                        type="button"
                        className="rg-btn rg-btn-icon"
                        data-tip="Renommer"
                        aria-label={`Renommer ${songbook.name}`}
                        disabled={busy || saving}
                        onClick={() => {
                          setEditingId(songbook.id)
                          setEditForm({ name: songbook.name, abbreviation: songbook.abbreviation ?? '', description: songbook.description ?? '' })
                        }}
                      >
                        <Pencil className="rg-icon-sm" />
                      </button>
                      <button
                        type="button"
                        className="rg-btn rg-btn-icon rg-btn-quiet"
                        data-tip="Supprimer"
                        aria-label={`Supprimer ${songbook.name}`}
                        disabled={busy || saving}
                        onClick={() => remove(songbook)}
                      >
                        <Trash2 className="rg-icon-sm" />
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}

        <footer className="rg-songbook-foot">
          <span className="rg-hint">Les recueils du catalogue sont téléchargés dans la bibliothèque.</span>
          <button type="button" className="rg-btn" disabled={busy || saving} onClick={onImport}>
            Importer des recueils
          </button>
        </footer>
      </div>
    </dialog>
  )
}
