import { Clock3, ListPlus, X } from 'lucide-react'
import type { SearchResult, VersePayload, VerseResult } from '@verse-cast/shared'
import { Tooltip } from './Tooltip'
import { verseTranslationCode } from '../lib/verse-utils'
import { useShakeClass } from '../hooks/useShakeClass'

interface PendingVersePanelProps {
  verse: SearchResult | VerseResult
  verses: VersePayload[] | null
  loading: boolean
  error: string | null
  onAir: boolean
  busy: boolean
  liveOutputEnabled: boolean
  fallbackTranslation: string
  onQueue: () => void
  onClear: () => void
  queueShakeToken?: number
}

export function PendingVersePanel({
  verse,
  verses,
  loading,
  error,
  onAir,
  busy,
  liveOutputEnabled,
  fallbackTranslation,
  onQueue,
  onClear,
  queueShakeToken,
}: PendingVersePanelProps) {
  const translationCode = verseTranslationCode(verse, fallbackTranslation)
  const queueShakeClass = useShakeClass(queueShakeToken)

  return (
    <section className="vc-pending-verse" aria-label="Verset en attente">
      <div className="vc-pending-verse-header">
        <div className="vc-pending-verse-title">
          <span className="vc-pending-verse-title-icon" aria-hidden="true">
            <Clock3 className="h-3.5 w-3.5" strokeWidth={2} />
          </span>
          <span>{liveOutputEnabled ? 'Verset sélectionné' : 'Prévisualisation'}</span>
        </div>
        <span
          className={`vc-pending-verse-status${
            onAir && liveOutputEnabled ? ' vc-pending-verse-status-live' : ''
          }${!liveOutputEnabled ? ' vc-pending-verse-status-preview' : ''}`}
        >
          {!liveOutputEnabled
            ? 'Prévisualisation seule'
            : onAir
              ? 'À l\'antenne'
              : 'Live actif, cliquez pour diffuser'}
        </span>
      </div>

      <div className="vc-pending-verse-meta">
        <span className="vc-ref">{verse.reference}</span>
        <span className="vc-pending-verse-translation">{translationCode}</span>
      </div>

      {loading ? (
        <p className="vc-pending-verse-loading">Chargement du verset…</p>
      ) : error ? (
        <p className="vc-pending-verse-error">{error}</p>
      ) : verses && verses.length > 0 ? (
        <div className="vc-pending-verse-text">
          {verses.map((item) => (
            <p key={`${item.translationCode}-${item.verse}`} className="vc-pending-verse-line">
              {verses.length > 1 ? (
                <span className="vc-pending-verse-line-tag">{item.translationCode}</span>
              ) : null}
              {item.text}
            </p>
          ))}
        </div>
      ) : (
        <p className="vc-pending-verse-line">{verse.text}</p>
      )}

      <div className="vc-pending-verse-actions">
        <Tooltip label="Ajouter à la file (Q)">
          <button
            type="button"
            className={`vc-btn vc-btn-secondary text-xs vc-queue-add-btn ${queueShakeClass}`.trim()}
            disabled={busy || loading || Boolean(error)}
            onClick={onQueue}
          >
            <ListPlus className="h-3.5 w-3.5" strokeWidth={2} />
            File
          </button>
        </Tooltip>
        <Tooltip label="Effacer la sélection">
          <button
            type="button"
            className="vc-btn vc-btn-ghost text-xs"
            disabled={busy}
            onClick={onClear}
            aria-label="Effacer la sélection"
          >
            <X className="h-3.5 w-3.5" strokeWidth={2} />
            Effacer
          </button>
        </Tooltip>
      </div>
    </section>
  )
}
