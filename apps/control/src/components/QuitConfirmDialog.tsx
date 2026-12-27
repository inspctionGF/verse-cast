import { useEffect, useId, useRef } from 'react'
import { LogOut, Monitor, Radio } from 'lucide-react'

interface QuitConfirmDialogProps {
  open: boolean
  onCancel: () => void
  /** Masque la régie sans rien arrêter. */
  onBackground: () => void
  onConfirm: () => void
}

export function QuitConfirmDialog({ open, onCancel, onBackground, onConfirm }: QuitConfirmDialogProps) {
  const titleId = useId()
  const descId = useId()
  const ref = useRef<HTMLDialogElement>(null)

  // Un vrai modal : sinon la question resterait cachée sous les Préférences ou l'éditeur déjà ouverts.
  useEffect(() => {
    if (open && !ref.current?.open) ref.current?.showModal()
  }, [open])

  if (!open) return null

  return (
    <dialog
      ref={ref}
      className="vc-modal-root vc-quit-modal-root"
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel()
      }}
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
    >
      <div className="vc-quit-modal">
        <header className="vc-quit-modal-header">
          <span className="vc-quit-modal-icon" aria-hidden="true">
            <LogOut className="h-5 w-5" strokeWidth={2} />
          </span>
          <div className="vc-quit-modal-header-copy">
            <h2 id={titleId} className="vc-quit-modal-title">
              Quitter VerseCast
            </h2>
            <p id={descId} className="vc-quit-modal-text">
              Voulez-vous vraiment quitter VerseCast&nbsp;? La diffusion et le serveur local seront
              arrêtés.
            </p>
          </div>
        </header>

        <ul className="vc-quit-modal-notes" aria-label="Conséquences de la fermeture">
          <li>
            <Monitor className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            <span>La sortie OBS et le flux NDI seront interrompus.</span>
          </li>
          <li>
            <Radio className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            <span>Le serveur local sera arrêté sur cette machine.</span>
          </li>
        </ul>

        <footer className="vc-quit-modal-actions">
          <button
            type="button"
            className="vc-btn vc-btn-ghost vc-quit-modal-btn"
            onClick={onCancel}
          >
            Annuler
          </button>
          <button type="button" className="vc-btn vc-btn-secondary vc-quit-modal-btn" onClick={onBackground}>
            Garder en arrière-plan
          </button>
          <button type="button" className="vc-btn vc-btn-danger vc-quit-modal-btn" onClick={onConfirm}>
            Quitter
          </button>
        </footer>
      </div>
    </dialog>
  )
}
