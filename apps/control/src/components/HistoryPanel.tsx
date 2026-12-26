import { History } from 'lucide-react'
import type { HistoryEntry } from '@verse-cast/shared'
import { CollapsiblePane } from './CollapsiblePane'

interface HistoryPanelProps {
  history: HistoryEntry[]
  onSelect: (entry: HistoryEntry) => void
}

function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp
  const minutes = Math.floor(diff / 60_000)
  if (minutes < 1) return "À l'instant"
  if (minutes < 60) return `Il y a ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `Il y a ${hours} h`
  const days = Math.floor(hours / 24)
  return `Il y a ${days} j`
}

export function HistoryPanel({ history, onSelect }: HistoryPanelProps) {
  return (
    <CollapsiblePane id="panel-history" className="vc-collapsible-subpane vc-history-pane">
      <CollapsiblePane.Header className="vc-collapsible-subpane-header">
        <div className="vc-panel-title">
          <span className="vc-subpane-title-icon" aria-hidden="true">
            <History className="h-3.5 w-3.5" strokeWidth={2} />
          </span>
          <span>Historique ({history.length})</span>
        </div>
      </CollapsiblePane.Header>

      <CollapsiblePane.Body className="vc-collapsible-subpane-body vc-history-pane-body">
        {history.length === 0 ? (
          <p className="vc-history-empty">Aucun verset affiché récemment.</p>
        ) : (
          <ul className="vc-history-list vc-scroll">
            {history.map((entry) => (
              <li key={entry.id} className="vc-history-item">
                <button
                  type="button"
                  onClick={() => onSelect(entry)}
                  className="vc-history-badge"
                  data-tip={entry.text}
                >
                  <span className="vc-ref">{entry.reference}</span>
                  <span className="vc-history-badge-translation">{entry.translation}</span>
                  <span className="vc-history-badge-time">{formatRelativeTime(entry.displayedAt)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </CollapsiblePane.Body>
    </CollapsiblePane>
  )
}
