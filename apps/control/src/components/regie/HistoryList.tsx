import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import type { HistoryEntry } from '@verse-cast/shared'
import { formatRelativeTime } from '../../lib/companion-verse-utils'
import { ContentIcon } from './ContentIcon'
import { useDialogs } from '../dialogs/DialogsProvider'

type Filter = 'all' | 'verse' | 'song'

const FILTERS: ReadonlyArray<{ value: Filter; label: string }> = [
  { value: 'all', label: 'Tout' },
  { value: 'verse', label: 'Versets' },
  { value: 'song', label: 'Chants' },
]

interface HistoryListProps {
  history: HistoryEntry[]
  onSelect: (entry: HistoryEntry) => void
  onClear: () => void
}

export function HistoryList({ history, onSelect, onClear }: HistoryListProps) {
  const [filter, setFilter] = useState<Filter>('all')
  const { confirm } = useDialogs()
  const shown = history.filter((entry) => filter === 'all' || Boolean(entry.song) === (filter === 'song'))

  return (
    <>
      <div className="rg-nav-tools rg-history-tools">
        <div className="rg-segment rg-segment-sm" role="group" aria-label="Filtrer l'historique">
          {FILTERS.map(({ value, label }) => (
            <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="rg-btn rg-btn-icon rg-btn-quiet"
          data-tip="Effacer l'historique"
          aria-label="Effacer l'historique"
          disabled={history.length === 0}
          onClick={() => {
            void confirm({ title: 'Effacer l’historique ?', message: 'Le rapport des chants n’est pas touché.', confirmLabel: 'Effacer', danger: true }).then((accepted) => accepted && onClear())
          }}
        >
          <Trash2 className="rg-icon-sm" />
        </button>
      </div>
      {shown.length === 0 ? (
        <p className="rg-empty">
          {history.length === 0
            ? 'Les versets et les chants envoyés au programme apparaîtront ici.'
            : `Aucun ${filter === 'song' ? 'chant' : 'verset'} dans l’historique.`}
        </p>
      ) : (
        <ul className="rg-books vc-scroll">
          {shown.map((entry) => (
            <li key={entry.id}>
              <button type="button" className="rg-row rg-row-tall rg-row-icon" data-tip={entry.text} onClick={() => onSelect(entry)}>
                <ContentIcon song={Boolean(entry.song)} card={entry.card} />
                <span className="rg-row-title rg-ref">{entry.reference}</span>
                <span className="rg-row-meta">{entry.song ? '' : entry.translation}</span>
                <span className="rg-row-sub">{formatRelativeTime(entry.displayedAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
