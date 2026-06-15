import { ListPlus } from 'lucide-react'
import type { SearchResult } from '@verse-cast/shared'
import { Tooltip } from './Tooltip'
import { useShakeClass } from '../hooks/useShakeClass'

interface SearchResultsProps {
  results: SearchResult[]
  selectedIndex: number
  pendingReference: string | null
  onSelect: (result: SearchResult, index: number) => void
  onQueue: (result: SearchResult) => void
  loading: boolean
  busy?: boolean
  liveOutputEnabled: boolean
  queueDuplicateShake?: { source: string; token: number } | null
}

export function SearchResults({
  results,
  selectedIndex,
  pendingReference,
  onSelect,
  onQueue,
  loading,
  busy = false,
  liveOutputEnabled,
  queueDuplicateShake = null,
}: SearchResultsProps) {
  if (loading) {
    return (
      <div className="space-y-2 py-2">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="animate-pulse rounded-[var(--vc-radius-sm)] border border-[var(--vc-border)] bg-[var(--vc-surface)] p-3"
          >
            <div className="mb-2 h-3 w-24 rounded bg-white/10" />
            <div className="h-2 w-full rounded bg-white/[0.06]" />
          </div>
        ))}
      </div>
    )
  }

  if (results.length === 0) {
    return (
      <p className="py-6 text-left text-xs leading-relaxed text-[var(--vc-text-muted)]">
        Aucun résultat. Essayez une référence (Jean 3:16) ou un mot-clé.
      </p>
    )
  }

  return (
    <>
      <p className="vc-search-results-hint">
        {liveOutputEnabled
          ? 'Live actif — clic gauche : diffuser · clic droit ou + : file d\'attente'
          : 'Prévisualisation seule — clic gauche : aperçu · clic droit ou + : file d\'attente'}
      </p>
      <ul className="vc-search-results-list">
        {results.map((result, index) => {
          const isSelected = selectedIndex === index
          const isPending =
            pendingReference?.toLowerCase() === result.reference.toLowerCase()

          return (
            <li key={result.id}>
              <div
                className={`vc-search-result-row${
                  isSelected ? ' vc-search-result-row-selected' : ''
                }${isPending ? ' vc-search-result-row-pending' : ''}`}
                onContextMenu={(event) => {
                  event.preventDefault()
                  onQueue(result)
                }}
              >
                <button
                  type="button"
                  onClick={() => onSelect(result, index)}
                  className="vc-search-result-main"
                >
                  <div className="vc-search-result-head">
                    <span className="vc-ref text-xs">{result.reference}</span>
                    <span className="vc-search-result-translation">
                      {result.translationCode}
                    </span>
                  </div>
                  <p className="vc-search-result-snippet">
                    {result.snippet.replace(/\[|\]/g, '')}
                  </p>
                  {isPending ? (
                    <span className="vc-search-result-pending-badge">
                      {liveOutputEnabled ? 'Sélectionné' : 'En attente'}
                    </span>
                  ) : null}
                </button>

                <div className="vc-search-result-actions">
                  <SearchResultQueueButton
                    reference={result.reference}
                    busy={busy}
                    shakeToken={
                      queueDuplicateShake?.source === result.reference
                        ? queueDuplicateShake.token
                        : undefined
                    }
                    onQueue={() => onQueue(result)}
                  />
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function SearchResultQueueButton({
  reference,
  busy,
  shakeToken,
  onQueue,
}: {
  reference: string
  busy: boolean
  shakeToken?: number
  onQueue: () => void
}) {
  const queueShakeClass = useShakeClass(shakeToken)

  return (
    <Tooltip label="Ajouter à la file">
      <button
        type="button"
        className={`vc-btn vc-btn-ghost vc-btn-icon vc-search-result-action vc-queue-add-btn ${queueShakeClass}`.trim()}
        disabled={busy}
        aria-label={`Ajouter ${reference} à la file`}
        onClick={(event) => {
          event.stopPropagation()
          onQueue()
        }}
      >
        <ListPlus className="h-3.5 w-3.5" strokeWidth={2} />
      </button>
    </Tooltip>
  )
}
