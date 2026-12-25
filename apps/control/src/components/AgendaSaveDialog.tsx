import { useEffect, useId, useRef, useState } from 'react'
import { Calendar, Save } from 'lucide-react'
import { normalizeAgendaName } from '@verse-cast/shared'

interface AgendaSaveDialogProps {
  open: boolean
  title: string
  description: string
  initialName: string
  initialNote?: string
  confirmLabel: string
  busy: boolean
  onConfirm: (name: string, note?: string) => void
  onCancel: () => void
}

export function AgendaSaveDialog({
  open,
  title,
  description,
  initialName,
  initialNote = '',
  confirmLabel,
  busy,
  onConfirm,
  onCancel,
}: AgendaSaveDialogProps) {
  const titleId = useId()
  const descId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(initialName)
  const [note, setNote] = useState(initialNote)
  const [nameError, setNameError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setName(initialName)
    setNote(initialNote)
    setNameError(null)
    window.setTimeout(() => inputRef.current?.focus(), 0)
  }, [open, initialName, initialNote])

  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onCancel])

  if (!open) return null

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const trimmed = normalizeAgendaName(name)
    if (!trimmed) {
      setNameError('Indiquez un nom pour le service.')
      return
    }
    onConfirm(trimmed, note.trim() || undefined)
  }

  return (
    <div className="vc-modal-root" role="presentation" onClick={onCancel}>
      <div
        className="vc-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="vc-modal-icon" aria-hidden="true">
          <Calendar className="h-5 w-5" strokeWidth={2} />
        </div>

        <h2 id={titleId} className="vc-modal-title">
          {title}
        </h2>

        <p id={descId} className="vc-modal-text">
          {description}
        </p>

        <form className="vc-modal-create-block vc-modal-create-block-first" onSubmit={handleSubmit}>
          <label className="vc-modal-field-label" htmlFor={`${titleId}-name`}>
            Nom de l&apos;agenda
          </label>
          <input
            id={`${titleId}-name`}
            ref={inputRef}
            type="text"
            value={name}
            disabled={busy}
            onChange={(event) => {
              setName(event.target.value)
              setNameError(null)
            }}
            className="vc-input w-full text-left text-sm"
            placeholder="Culte du dimanche 15 juin"
          />
          {nameError ? <p className="vc-modal-error">{nameError}</p> : null}

          <label className="vc-modal-field-label mt-3" htmlFor={`${titleId}-note`}>
            Note (optionnelle)
          </label>
          <textarea
            id={`${titleId}-note`}
            value={note}
            disabled={busy}
            onChange={(event) => setNote(event.target.value)}
            className="vc-input vc-textarea w-full text-left text-sm"
            rows={2}
            placeholder="Lecture, annonces, louange…"
          />

          <div className="vc-modal-actions">
            <button
              type="submit"
              className="vc-btn vc-btn-primary vc-modal-action-btn"
              disabled={busy}
            >
              <Save className="h-4 w-4 shrink-0" strokeWidth={2} />
              {confirmLabel}
            </button>
            <button
              type="button"
              className="vc-btn vc-btn-ghost vc-modal-cancel-btn"
              disabled={busy}
              onClick={onCancel}
            >
              Annuler
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
