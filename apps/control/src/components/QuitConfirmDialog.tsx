import { useEffect, useId, useRef } from 'react'
import { LogOut, Monitor, Radio } from 'lucide-react'

interface QuitConfirmDialogProps {
  open: boolean
  onCancel: () => void
  onConfirm: () => void
}

export function QuitConfirmDialog({ open, onCancel, onConfirm }: QuitConfirmDialogProps) {
  const titleId = useId()
  const descId = useId()
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    window.setTimeout(() => cancelRef.current?.focus(), 0)

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onCancel()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onCancel])

  if (!open) return null

  return (
    <div className="vc-modal-root vc-quit-modal-root" role="presentation" onClick={onCancel}>
      <div
        className="vc-quit-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        onClick={(event) => event.stopPropagation()}
      >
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
            ref={cancelRef}
            type="button"
            className="vc-btn vc-btn-ghost vc-quit-modal-btn"
            onClick={onCancel}
          >
            Annuler
          </button>
          <button type="button" className="vc-btn vc-btn-danger vc-quit-modal-btn" onClick={onConfirm}>
            Quitter
          </button>
        </footer>
      </div>
    </div>
  )
}
