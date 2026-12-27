import { useEffect, useState, type KeyboardEvent } from 'react'
import { X } from 'lucide-react'
import type { Announcement } from './content'
import { markSeen } from './seen'

interface WhatsNewProps {
  items: Announcement[]
  onAction: (command: string) => void
  onClose: () => void
}

/**
 * Annonces dans le coin de la régie. Ce n'est pas un `role="dialog"` : la régie y verrait un modal et
 * couperait ses raccourcis. Échap ne ferme la carte que si le focus est dedans ; ailleurs, c'est l'écran noir.
 */
export function WhatsNew({ items, onAction, onClose }: WhatsNewProps) {
  const [index, setIndex] = useState(0)
  const item = items[index]!
  const last = index === items.length - 1

  useEffect(() => markSeen([item.id]), [item.id])

  const dismiss = () => {
    markSeen(items.map(({ id }) => id))
    onClose()
  }

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    dismiss()
  }

  return (
    <aside className="ob ob-card ob-news" aria-label="Nouveautés" onKeyDown={handleKeyDown}>
      <header>
        <span className="ob-badge">{item.badge}</span>
        {items.length > 1 ? (
          <span className="ob-step">
            {index + 1}/{items.length}
          </span>
        ) : null}
        <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label="Fermer les nouveautés" onClick={dismiss}>
          <X className="rg-icon" aria-hidden="true" />
        </button>
      </header>
      <div aria-live="polite">
        {item.image ? <img key={item.image.src} src={item.image.src} alt={item.image.alt} width={640} height={360} /> : null}
        <h2>{item.title}</h2>
        <p>{item.description}</p>
      </div>
      <footer>
        <button
          type="button"
          className="rg-btn pf-primary"
          onClick={() => {
            onClose()
            onAction(item.action.command)
          }}
        >
          {item.action.label}
        </button>
        <button type="button" className="rg-btn rg-btn-quiet" onClick={last ? dismiss : () => setIndex(index + 1)}>
          {last ? 'Fermer' : 'Suivant'}
        </button>
      </footer>
    </aside>
  )
}
