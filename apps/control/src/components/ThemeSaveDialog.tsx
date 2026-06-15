import { useEffect, useId, useRef, useState } from 'react'
import { AlertTriangle, CopyPlus, Replace, Save } from 'lucide-react'
import type { ThemePreset, ThemeSavePromptContext } from '@verse-cast/shared'
import { findCustomThemeByName, normalizeThemeName } from '@verse-cast/shared'

interface ThemeSaveDialogProps {
  open: boolean
  context: ThemeSavePromptContext
  presets: ThemePreset[]
  busy: boolean
  onConfirmUpdate: () => void
  onConfirmOverwrite: () => void
  onConfirmCreate: (name: string) => void
  onCancel: () => void
}

function dialogCopy(context: ThemeSavePromptContext) {
  switch (context.kind) {
    case 'update':
      return {
        title: 'Confirmer la modification',
        description: (
          <>
            Vous êtes sur le point de mettre à jour le thème{' '}
            <strong>« {context.updateTargetName} »</strong> avec les réglages actuels. Vous pouvez
            aussi enregistrer une copie sous un autre nom.
          </>
        ),
      }
    case 'create':
      return {
        title: 'Créer un nouveau thème',
        description: (
          <>
            Enregistrer un nouveau thème personnalisé{' '}
            <strong>« {context.requestedName} »</strong> avec les réglages actuels ?
          </>
        ),
      }
    case 'conflict':
      return {
        title: 'Un thème porte déjà ce nom',
        description: (
          <>
            Le thème personnalisé <strong>« {context.overwriteTargetName} »</strong> existe déjà.
            Que souhaitez-vous faire avec <strong>« {context.requestedName} »</strong> ?
          </>
        ),
      }
  }
}

export function ThemeSaveDialog({
  open,
  context,
  presets,
  busy,
  onConfirmUpdate,
  onConfirmOverwrite,
  onConfirmCreate,
  onCancel,
}: ThemeSaveDialogProps) {
  const titleId = useId()
  const descId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const initialName =
    context.kind === 'create' ? context.requestedName : context.suggestedName
  const [newName, setNewName] = useState(initialName)
  const [nameError, setNameError] = useState<string | null>(null)
  const copy = dialogCopy(context)

  useEffect(() => {
    if (!open) return
    setNewName(context.kind === 'create' ? context.requestedName : context.suggestedName)
    setNameError(null)
    window.setTimeout(() => inputRef.current?.focus(), 0)
  }, [open, context])

  useEffect(() => {
    if (!open) return

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onCancel()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onCancel])

  if (!open) return null

  function validateCreateName(excludedId: string | null): string | null {
    const trimmed = normalizeThemeName(newName)
    if (!trimmed) {
      return 'Indiquez un nom pour le nouveau thème.'
    }

    const conflict = findCustomThemeByName(presets, trimmed)
    if (conflict && conflict.id !== excludedId) {
      return `Le nom « ${trimmed} » est déjà utilisé. Modifiez-le ou remplacez le thème existant.`
    }

    return null
  }

  function handleCreateNew(excludedId: string | null) {
    const error = validateCreateName(excludedId)
    if (error) {
      setNameError(error)
      return
    }
    onConfirmCreate(normalizeThemeName(newName))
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
          {context.kind === 'conflict' ? (
            <AlertTriangle className="h-5 w-5" strokeWidth={2} />
          ) : (
            <Save className="h-5 w-5" strokeWidth={2} />
          )}
        </div>

        <h2 id={titleId} className="vc-modal-title">
          {copy.title}
        </h2>

        <p id={descId} className="vc-modal-text">
          {copy.description}
        </p>

        <div className="vc-modal-actions">
          {context.kind === 'update' && context.updateTargetId && (
            <button
              type="button"
              className="vc-btn vc-btn-primary vc-modal-action-btn"
              disabled={busy}
              onClick={onConfirmUpdate}
            >
              <Replace className="h-4 w-4 shrink-0" strokeWidth={2} />
              Mettre à jour « {context.updateTargetName} »
            </button>
          )}

          {context.kind === 'create' && (
            <div className="vc-modal-create-block vc-modal-create-block-first">
              <label className="vc-modal-field-label" htmlFor={`${titleId}-name`}>
                Nom du nouveau thème :
              </label>
              <input
                id={`${titleId}-name`}
                ref={inputRef}
                type="text"
                value={newName}
                disabled={busy}
                onChange={(event) => {
                  setNewName(event.target.value)
                  setNameError(null)
                }}
                className="vc-input w-full text-left text-sm"
              />
              {nameError && <p className="vc-modal-error">{nameError}</p>}
              <button
                type="button"
                className="vc-btn vc-btn-primary vc-modal-action-btn"
                disabled={busy}
                onClick={() => handleCreateNew(null)}
              >
                <CopyPlus className="h-4 w-4 shrink-0" strokeWidth={2} />
                Créer le thème
              </button>
            </div>
          )}

          {context.kind === 'conflict' && context.overwriteTargetId && (
            <button
              type="button"
              className="vc-btn vc-btn-secondary vc-modal-action-btn"
              disabled={busy}
              onClick={onConfirmOverwrite}
            >
              <Replace className="h-4 w-4 shrink-0" strokeWidth={2} />
              Remplacer « {context.overwriteTargetName} »
            </button>
          )}

          {(context.kind === 'update' || context.kind === 'conflict') && (
            <div className="vc-modal-create-block">
              <label className="vc-modal-field-label" htmlFor={`${titleId}-name`}>
                Enregistrer sous un autre nom :
              </label>
              <input
                id={`${titleId}-name`}
                ref={inputRef}
                type="text"
                value={newName}
                disabled={busy}
                onChange={(event) => {
                  setNewName(event.target.value)
                  setNameError(null)
                }}
                className="vc-input w-full text-left text-sm"
              />
              {nameError && <p className="vc-modal-error">{nameError}</p>}
              <button
                type="button"
                className="vc-btn vc-btn-primary vc-modal-action-btn"
                disabled={busy}
                onClick={() => handleCreateNew(context.updateTargetId ?? context.overwriteTargetId)}
              >
                <CopyPlus className="h-4 w-4 shrink-0" strokeWidth={2} />
                Créer un nouveau thème
              </button>
            </div>
          )}

          <button
            type="button"
            className="vc-btn vc-btn-ghost vc-modal-cancel-btn"
            disabled={busy}
            onClick={onCancel}
          >
            Annuler
          </button>
        </div>
      </div>
    </div>
  )
}
