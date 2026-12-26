import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { ShortcutKeys } from './ShortcutKeys'
import { SHORTCUTS } from './shortcuts'

export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="rg-dialog"
      aria-labelledby="rg-shortcuts-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close()
      }}
    >
      <div className="rg-dialog-body">
        <header>
          <h2 id="rg-shortcuts-title">Raccourcis clavier</h2>
          <button
            type="button"
            className="rg-btn rg-btn-icon rg-btn-quiet"
            aria-label="Fermer"
            onClick={() => dialogRef.current?.close()}
          >
            <X className="rg-icon" />
          </button>
        </header>
        <dl className="rg-shortcuts">
          {SHORTCUTS.map((item) => (
            <div key={item.label}>
              <dt>{item.label}</dt>
              <dd>
                <ShortcutKeys keys={item.keys} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </dialog>
  )
}
