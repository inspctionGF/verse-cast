import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeftRight,
  ChevronRight,
  LogOut,
  Moon,
  Radio,
  RotateCcw,
  Search,
  SkipForward,
  Smartphone,
  Wifi,
  WifiOff,
} from 'lucide-react'
import type { SearchResult } from '@verse-cast/shared'
import { DEFAULT_STAGE_ID } from '@verse-cast/shared'
import { useCompanionAuth } from '../hooks/useCompanionAuth'
import { useDisplayState } from '../hooks/useDisplayState'
import {
  companionDisplayQueueItem,
  companionFlip,
  companionNextInQueue,
  companionReset,
  searchCompanionVerses,
  companionSetBlack,
} from '../lib/companion-api'

function PinLoginScreen({
  error,
  onSubmit,
}: {
  error: string | null
  onSubmit: (pin: string) => Promise<boolean>
}) {
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (pin.trim().length < 4) return
    setBusy(true)
    await onSubmit(pin.trim())
    setBusy(false)
  }

  return (
    <div className="vc-companion-screen">
      <header className="vc-companion-header">
        <Smartphone className="h-6 w-6 text-[var(--vc-accent)]" strokeWidth={2} />
        <div>
          <h1 className="vc-companion-title">Compagnon téléphone</h1>
          <p className="vc-companion-subtitle">
            Saisissez le code PIN fourni par l&apos;opérateur pour contrôler la projection.
          </p>
        </div>
      </header>

      <form className="vc-companion-login" onSubmit={(event) => void handleSubmit(event)}>
        <label className="vc-companion-field">
          <span className="vc-companion-field-label">Code PIN</span>
          <input
            type="password"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={8}
            value={pin}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, ''))}
            className="vc-companion-pin-input"
            placeholder="••••••"
            autoFocus
          />
        </label>
        {error ? <p className="vc-companion-error">{error}</p> : null}
        <button type="submit" className="vc-companion-btn vc-companion-btn-primary" disabled={busy || pin.length < 4}>
          {busy ? 'Connexion…' : 'Se connecter'}
        </button>
      </form>
    </div>
  )
}

function DisabledScreen({ message }: { message?: string }) {
  return (
    <div className="vc-companion-screen">
      <header className="vc-companion-header">
        <Smartphone className="h-6 w-6 text-[var(--vc-text-muted)]" strokeWidth={2} />
        <div>
          <h1 className="vc-companion-title">Compagnon non activé</h1>
          <p className="vc-companion-subtitle">
            {message ??
              'Demandez à l\'opérateur d\'activer le compagnon téléphone depuis la régie (Liens → Compagnon).'}
          </p>
        </div>
      </header>
    </div>
  )
}

export function CompanionPage() {
  const auth = useCompanionAuth()
  const { connected, queue, registry, stageStates } = useDisplayState('companion')
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [searchBusy, setSearchBusy] = useState(false)
  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)

  const liveStageId = registry?.liveStageIds[0] ?? DEFAULT_STAGE_ID
  const liveState = stageStates[liveStageId]
  const liveStageName = registry?.stages.find((stage) => stage.id === liveStageId)?.name ?? 'Grand écran'

  const statusLabel = useMemo(() => {
    if (!connected) return 'Hors ligne'
    if (!liveState) return 'En attente'
    if (liveState.mode === 'black') return 'Écran noir'
    if (liveState.mode === 'empty') return 'Vide'
    if (liveState.mode === 'verse' && liveState.verses.length > 0) {
      return liveState.reference ?? 'Verset en direct'
    }
    return 'En attente'
  }, [connected, liveState])

  const runAction = useCallback(
    async (action: () => Promise<unknown>) => {
      if (!auth.token) return
      setActionBusy(true)
      setActionError(null)
      try {
        await action()
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Action impossible.')
      } finally {
        setActionBusy(false)
      }
    },
    [auth.token],
  )

  useEffect(() => {
    if (!auth.token || searchQuery.trim().length < 2) {
      setSearchResults([])
      return
    }

    const timer = window.setTimeout(() => {
      setSearchBusy(true)
      void searchCompanionVerses(auth.token!, searchQuery.trim())
        .then(setSearchResults)
        .catch(() => setSearchResults([]))
        .finally(() => setSearchBusy(false))
    }, 280)

    return () => window.clearTimeout(timer)
  }, [auth.token, searchQuery])

  if (auth.loading) {
    return (
      <div className="vc-companion-screen">
        <p className="vc-companion-subtitle">Chargement…</p>
      </div>
    )
  }

  if (auth.enabled === false) {
    if (auth.statusError) {
      return (
        <div className="vc-companion-screen">
          <header className="vc-companion-header">
            <Smartphone className="h-6 w-6 text-[var(--vc-danger)]" strokeWidth={2} />
            <div>
              <h1 className="vc-companion-title">Connexion impossible</h1>
              <p className="vc-companion-subtitle">{auth.statusError}</p>
            </div>
          </header>
        </div>
      )
    }
    return <DisabledScreen />
  }

  if (!auth.authenticated) {
    return <PinLoginScreen error={auth.error} onSubmit={auth.login} />
  }

  return (
    <div className="vc-companion-app">
      <header className="vc-companion-topbar">
        <div className="vc-companion-topbar-copy">
          <p className="vc-companion-topbar-label">
            <Smartphone className="h-4 w-4 shrink-0 text-[var(--vc-accent)]" strokeWidth={2} />
            Compagnon · {liveStageName}
          </p>
          <p className="vc-companion-topbar-status">
            {connected ? (
              <>
                <Wifi className="h-3.5 w-3.5 shrink-0 text-[var(--vc-live)]" strokeWidth={2} />
                {statusLabel}
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5 shrink-0 text-[var(--vc-danger)]" strokeWidth={2} />
                Connexion perdue
              </>
            )}
          </p>
        </div>
        <button
          type="button"
          className="vc-companion-icon-btn"
          aria-label="Se déconnecter"
          onClick={() => void auth.logout()}
        >
          <LogOut className="h-4 w-4" strokeWidth={2} />
        </button>
      </header>

      <section className="vc-companion-now">
        <p className="vc-companion-section-label">
          <Radio className="h-3.5 w-3.5 shrink-0 text-[var(--vc-live)]" strokeWidth={2} />
          À l&apos;antenne
        </p>
        {liveState?.mode === 'verse' && liveState.verses[0] ? (
          <div className="vc-companion-verse-card">
            <p className="vc-companion-verse-ref">{liveState.reference}</p>
            <p className="vc-companion-verse-text">{liveState.verses[0].text}</p>
          </div>
        ) : (
          <p className="vc-companion-empty-state">
            {liveState?.mode === 'black'
              ? 'Écran noir actif sur la projection.'
              : 'Aucun verset affiché pour le moment.'}
          </p>
        )}
      </section>

      <section className="vc-companion-actions">
        <p className="vc-companion-section-label">Actions rapides</p>
        <div className="vc-companion-action-grid">
          <button
            type="button"
            className="vc-companion-action-btn vc-companion-action-primary"
            disabled={actionBusy || queue.length === 0}
            onClick={() => void runAction(() => companionNextInQueue(auth.token!))}
          >
            <SkipForward className="h-5 w-5 shrink-0" strokeWidth={2} />
            <span>Suivant</span>
            {queue.length > 0 ? <span className="vc-companion-badge">{queue.length}</span> : null}
          </button>
          <button
            type="button"
            className="vc-companion-action-btn"
            disabled={actionBusy}
            onClick={() => void runAction(() => companionFlip(auth.token!))}
          >
            <ArrowLeftRight className="h-5 w-5 shrink-0" strokeWidth={2} />
            <span>Basculer</span>
          </button>
          <button
            type="button"
            className="vc-companion-action-btn"
            disabled={actionBusy}
            onClick={() => void runAction(() => companionSetBlack(auth.token!))}
          >
            <Moon className="h-5 w-5 shrink-0" strokeWidth={2} />
            <span>Noir</span>
          </button>
          <button
            type="button"
            className="vc-companion-action-btn"
            disabled={actionBusy}
            onClick={() => void runAction(() => companionReset(auth.token!))}
          >
            <RotateCcw className="h-5 w-5 shrink-0" strokeWidth={2} />
            <span>Effacer</span>
          </button>
        </div>
        {actionError ? <p className="vc-companion-error">{actionError}</p> : null}
      </section>

      <section className="vc-companion-queue">
        <div className="vc-companion-queue-header">
          <p className="vc-companion-section-label">File d&apos;attente</p>
          <span className="vc-companion-queue-count">{queue.length}</span>
        </div>
        {queue.length === 0 ? (
          <p className="vc-companion-empty-state">La file est vide.</p>
        ) : (
          <ul className="vc-companion-queue-list">
            {queue.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="vc-companion-queue-item"
                  disabled={actionBusy}
                  onClick={() =>
                    void runAction(() =>
                      companionDisplayQueueItem(
                        auth.token!,
                        item.reference,
                        item.translation,
                        item.dual,
                        item.secondaryTranslation,
                      ),
                    )
                  }
                >
                  <span className="vc-companion-queue-ref">{item.reference}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--vc-text-faint)]" strokeWidth={2} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="vc-companion-search">
        <button
          type="button"
          className="vc-companion-search-toggle"
          aria-expanded={searchOpen}
          onClick={() => setSearchOpen((value) => !value)}
        >
          <Search className="h-4 w-4 shrink-0 text-[var(--vc-accent)]" strokeWidth={2} />
          <span>Rechercher un verset</span>
        </button>
        {searchOpen ? (
          <div className="vc-companion-search-panel">
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Référence ou mot-clé…"
              className="vc-companion-search-input"
            />
            {searchBusy ? <p className="vc-companion-empty-state">Recherche…</p> : null}
            {!searchBusy && searchQuery.trim().length >= 2 && searchResults.length === 0 ? (
              <p className="vc-companion-empty-state">Aucun résultat.</p>
            ) : null}
            <ul className="vc-companion-search-results">
              {searchResults.map((result) => (
                <li key={`${result.reference}-${result.translation}`}>
                  <button
                    type="button"
                    className="vc-companion-search-item"
                    disabled={actionBusy}
                    onClick={() =>
                      void runAction(() =>
                        companionDisplayQueueItem(auth.token!, result.reference, result.translation),
                      )
                    }
                  >
                    <span className="vc-companion-search-ref">{result.reference}</span>
                    <span className="vc-companion-search-snippet">{result.text}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <footer className="vc-companion-footer">
        <p className="vc-companion-footer-text">
          Les actions sont diffusées immédiatement sur les stages live ({registry?.liveStageIds.length ?? 0}).
        </p>
      </footer>
    </div>
  )
}
