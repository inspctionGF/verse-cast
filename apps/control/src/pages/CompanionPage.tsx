import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  History,
  Languages,
  LayoutGrid,
  ListOrdered,
  LogOut,
  Moon,
  Radio,
  RotateCcw,
  Search,
  Send,
  SkipForward,
  Smartphone,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import type { HistoryEntry, QueuedVerse, SearchResult } from '@verse-cast/shared'
import { DEFAULT_STAGE_ID } from '@verse-cast/shared'
import { useCompanionAuth } from '../hooks/useCompanionAuth'
import { useCompanionRemote } from '../hooks/useCompanionRemote'
import { useCompanionRouteScroll } from '../hooks/useCompanionRouteScroll'
import { useDisplayState } from '../hooks/useDisplayState'
import { useWakeLock } from '../hooks/useWakeLock'
import { Combobox } from '../components/Combobox'
import { CompanionSongResults, CompanionSongSlides } from '../components/CompanionSongs'
import { fetchTranslations } from '../lib/api'
import {
  companionFlip,
  companionNextInQueue,
  companionReset,
  companionSetBlack,
  searchCompanionVerses,
} from '../lib/companion-api'
import { companionHaptic, formatRelativeTime } from '../lib/companion-verse-utils'

type CompanionTab = 'control' | 'queue' | 'search' | 'recents'

const COMPANION_PIN_LENGTH = 6

function PinLoginScreen({
  error,
  onSubmit,
}: {
  error: string | null
  onSubmit: (pin: string) => Promise<boolean>
}) {
  const [pinDigits, setPinDigits] = useState<string[]>(() => Array(COMPANION_PIN_LENGTH).fill(''))
  const [busy, setBusy] = useState(false)
  const pinInputRefs = useRef<Array<HTMLInputElement | null>>([])
  const pin = pinDigits.join('')

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (pin.length !== COMPANION_PIN_LENGTH) return
    setBusy(true)
    await onSubmit(pin)
    setBusy(false)
  }

  function applyDigits(startIndex: number, rawValue: string) {
    const digits = rawValue.replace(/\D/g, '').slice(0, COMPANION_PIN_LENGTH - startIndex)

    if (!digits) {
      const next = [...pinDigits]
      next[startIndex] = ''
      setPinDigits(next)
      return
    }

    setPinDigits((current) => {
      const next = [...current]
      digits.split('').forEach((digit, offset) => {
        next[startIndex + offset] = digit
      })
      return next
    })

    const nextFocusIndex = Math.min(startIndex + digits.length, COMPANION_PIN_LENGTH - 1)
    pinInputRefs.current[nextFocusIndex]?.focus()
  }

  function handleDigitKeyDown(index: number, event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Backspace' && !pinDigits[index] && index > 0) {
      event.preventDefault()
      pinInputRefs.current[index - 1]?.focus()
      return
    }

    if (event.key === 'Backspace' && pinDigits[index]) {
      event.preventDefault()
      const next = [...pinDigits]
      next[index] = ''
      setPinDigits(next)
      return
    }

    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault()
      pinInputRefs.current[index - 1]?.focus()
    }

    if (event.key === 'ArrowRight' && index < COMPANION_PIN_LENGTH - 1) {
      event.preventDefault()
      pinInputRefs.current[index + 1]?.focus()
    }
  }

  function handleDigitPaste(index: number, event: React.ClipboardEvent<HTMLInputElement>) {
    event.preventDefault()
    applyDigits(index, event.clipboardData.getData('text'))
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
          <span className="vc-companion-pin-grid" role="group" aria-label="Code PIN à 6 chiffres">
            {Array.from({ length: COMPANION_PIN_LENGTH }, (_, index) => (
              <input
                key={index}
                ref={(element) => {
                  pinInputRefs.current[index] = element
                }}
                type="password"
                inputMode="numeric"
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                pattern="[0-9]*"
                maxLength={index === 0 ? COMPANION_PIN_LENGTH : 1}
                value={pinDigits[index] ?? ''}
                onChange={(event) => applyDigits(index, event.target.value)}
                onKeyDown={(event) => handleDigitKeyDown(index, event)}
                onPaste={(event) => handleDigitPaste(index, event)}
                className="vc-companion-pin-cell"
                aria-label={`Chiffre ${index + 1} du code PIN`}
                autoFocus={index === 0}
              />
            ))}
          </span>
        </label>
        {error ? <p className="vc-companion-error">{error}</p> : null}
        <button
          type="submit"
          className="vc-companion-btn vc-companion-btn-primary"
          disabled={busy || pin.length !== COMPANION_PIN_LENGTH}
        >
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

function VerseCard({
  reference,
  verses,
  layout,
  variant,
  compact = false,
}: {
  reference?: string | null
  verses: Array<{ text: string; translationCode?: string }>
  layout?: 'single' | 'dual'
  variant: 'program' | 'preview'
  compact?: boolean
}) {
  return (
    <div className={`vc-companion-verse-card vc-companion-verse-card-${variant}${compact ? ' vc-companion-verse-card-compact' : ''}`}>
      {reference ? <p className="vc-companion-verse-ref">{reference}</p> : null}
      {verses.length === 0 ? (
        <p className="vc-companion-empty-state vc-companion-empty-state-card">
          {variant === 'preview' ? 'À préparer' : 'Vide'}
        </p>
      ) : (
        verses.map((verse, index) => (
          <p key={`${verse.translationCode ?? 'v'}-${index}`} className="vc-companion-verse-text" data-song={!verse.translationCode || undefined}>
            {layout === 'dual' && verse.translationCode ? (
              <span className="vc-companion-verse-lang">{verse.translationCode}</span>
            ) : null}
            {verse.text}
          </p>
        ))
      )}
    </div>
  )
}

function StepperControls({
  disabled,
  onPrev,
  onNext,
}: {
  disabled: boolean
  onPrev: () => void
  onNext: () => void
}) {
  return (
    <div className="vc-companion-stepper vc-companion-stepper-inline">
      <button
        type="button"
        className="vc-companion-stepper-btn"
        disabled={disabled}
        aria-label="Précédent"
        onClick={onPrev}
      >
        <ChevronLeft className="h-4 w-4" strokeWidth={2} />
      </button>
      <button
        type="button"
        className="vc-companion-stepper-btn"
        disabled={disabled}
        aria-label="Suivant"
        onClick={onNext}
      >
        <ChevronRight className="h-4 w-4" strokeWidth={2} />
      </button>
    </div>
  )
}

export function CompanionPage() {
  useCompanionRouteScroll()

  const auth = useCompanionAuth()
  const { connected, queue, history, registry, stageStates } = useDisplayState('companion')
  const [activeTab, setActiveTab] = useState<CompanionTab>('control')
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [searchBusy, setSearchBusy] = useState(false)
  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [translations, setTranslations] = useState<Array<{ code: string; name: string }>>([])
  const [translation, setTranslation] = useState('LSG')
  const [dualMode, setDualMode] = useState(false)
  const [secondaryTranslation, setSecondaryTranslation] = useState('KJF')

  const translationOptions = useMemo(
    () =>
      (translations.length > 0 ? translations : [{ code: 'LSG', name: 'Louis Segond 1910' }]).map((item) => ({
        value: item.code,
        label: `${item.code} - ${item.name}`,
      })),
    [translations],
  )

  const secondaryTranslationOptions = useMemo(
    () => translationOptions.filter((item) => item.value !== translation),
    [translation, translationOptions],
  )

  useWakeLock(Boolean(auth.authenticated))

  const {
    preview,
    previewVerses,
    previewLayout,
    previewLoading,
    previewError,
    takeBusy,
    armPreview,
    armPreviewFromDefaults,
    clearPreview,
    takePreview,
    stepVerse,
  } = useCompanionRemote({
    token: auth.token,
    translation,
    dualMode,
    secondaryTranslation,
    onActionError: setActionError,
  })

  const liveStageId = registry?.liveStageIds[0] ?? DEFAULT_STAGE_ID
  const liveState = stageStates[liveStageId]
  const liveStageName = registry?.stages.find((stage) => stage.id === liveStageId)?.name ?? 'Grand écran'

  const statusLabel = useMemo(() => {
    if (!connected) return 'Hors ligne'
    if (!liveState) return 'En attente'
    if (liveState.mode === 'black') return 'Écran noir'
    if (liveState.mode === 'empty') return 'Vide'
    if (liveState.mode === 'verse' && liveState.verses.length > 0) {
      return liveState.verses[0]?.reference ?? 'En direct'
    }
    return 'En attente'
  }, [connected, liveState])

  const liveSong = liveState?.mode === 'verse' ? liveState.verses[0]?.song : undefined
  const liveSongBase = liveSong && {
    song: { id: liveSong.id, slide: liveSong.slide },
    dual: liveState?.layout === 'dual' || dualMode,
  }
  const previewSongBase = preview?.song && { song: preview.song, dual: preview.dual }
  const openSongId = preview?.song?.id ?? liveSong?.id
  const liveReference =
    liveState?.mode === 'verse' ? (liveState.verses[0]?.reference ?? null) : null

  const runAction = useCallback(
    async (action: () => Promise<unknown>, haptic = true) => {
      if (!auth.token) return
      setActionBusy(true)
      setActionError(null)
      try {
        await action()
        if (haptic) companionHaptic(10)
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Action impossible.')
      } finally {
        setActionBusy(false)
      }
    },
    [auth.token],
  )

  useEffect(() => {
    fetchTranslations()
      .then(setTranslations)
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    if (!auth.token || searchQuery.trim().length < 2) {
      setSearchResults([])
      return
    }

    const timer = window.setTimeout(() => {
      setSearchBusy(true)
      void searchCompanionVerses(auth.token!, searchQuery.trim(), translation)
        .then(setSearchResults)
        .catch(() => setSearchResults([]))
        .finally(() => setSearchBusy(false))
    }, 280)

    return () => window.clearTimeout(timer)
  }, [auth.token, searchQuery, translation])

  const handleArmQueueItem = useCallback(
    (item: QueuedVerse) => {
      void armPreview({
        reference: item.reference,
        translation: item.translation,
        dual: item.dual,
        secondaryTranslation: item.secondaryTranslation,
        song: item.song,
      })
      setActiveTab('control')
    },
    [armPreview],
  )

  const handleArmSearchResult = useCallback(
    (result: SearchResult) => {
      void armPreviewFromDefaults(result.reference, result.translationCode)
      setActiveTab('control')
    },
    [armPreviewFromDefaults],
  )

  const handleArmHistoryEntry = useCallback(
    (entry: HistoryEntry) => {
      void armPreview({
        reference: entry.reference,
        translation: entry.translation,
        dual: Boolean(entry.dual),
        secondaryTranslation: entry.secondaryTranslation,
        song: entry.song,
      })
      setActiveTab('control')
    },
    [armPreview],
  )

  if (auth.loading) {
    return (
      <div className="vc-companion-shell">
        <main className="vc-companion-main">
          <div className="vc-companion-screen">
            <p className="vc-companion-subtitle">Chargement…</p>
          </div>
        </main>
      </div>
    )
  }

  if (auth.enabled === false) {
    if (auth.statusError) {
      return (
        <div className="vc-companion-shell">
          <main className="vc-companion-main">
            <div className="vc-companion-screen">
              <header className="vc-companion-header">
                <Smartphone className="h-6 w-6 text-[var(--vc-danger)]" strokeWidth={2} />
                <div>
                  <h1 className="vc-companion-title">Connexion impossible</h1>
                  <p className="vc-companion-subtitle">{auth.statusError}</p>
                </div>
              </header>
            </div>
          </main>
        </div>
      )
    }
    return (
      <div className="vc-companion-shell">
        <main className="vc-companion-main">
          <DisabledScreen />
        </main>
      </div>
    )
  }

  if (!auth.authenticated) {
    return (
      <div className="vc-companion-shell">
        <main className="vc-companion-main">
          <PinLoginScreen error={auth.error} onSubmit={auth.login} />
        </main>
      </div>
    )
  }

  const transportBusy = actionBusy || takeBusy
  const liveStageCount = registry?.liveStageIds.length ?? 0
  const commandTitle = preview ? 'Prêt à envoyer' : 'Préparez le prochain élément'
  const commandCopy = preview
    ? `${preview.reference} attend votre confirmation.`
    : 'Cherchez, choisissez, puis envoyez seulement quand la salle est prête.'

  return (
    <div className="vc-companion-shell">
      <header className="vc-companion-topbar vc-companion-topbar-fixed">
        <div className="vc-companion-brand-lockup">
          <span className="vc-companion-brand-mark" aria-hidden="true">
            <Smartphone className="h-4 w-4" strokeWidth={2} />
          </span>
          <div className="vc-companion-topbar-copy">
            <p className="vc-companion-topbar-label">Compagnon</p>
            <p className="vc-companion-topbar-status">{liveStageName} - {statusLabel}</p>
          </div>
        </div>
        <span className={`vc-companion-live-chip${connected ? ' vc-companion-live-chip-on' : ' vc-companion-live-chip-off'}`}>
          {connected ? (
            <Wifi className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
          ) : (
            <WifiOff className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
          )}
          {connected ? 'Direct' : 'Hors ligne'}
        </span>
        <button
          type="button"
          className="vc-companion-icon-btn"
          aria-label="Se déconnecter"
          onClick={() => void auth.logout()}
        >
          <LogOut className="h-4 w-4" strokeWidth={2} />
        </button>
      </header>

      <main className="vc-companion-main">
        {activeTab === 'control' ? (
          <div className="vc-companion-tab-panel">
            <section className="vc-companion-command-card">
              <div className="vc-companion-command-copy">
                <span className="vc-companion-command-kicker">Régie mobile</span>
                <h2>{commandTitle}</h2>
                <p>{commandCopy}</p>
              </div>
              <div className="vc-companion-command-meta" aria-label="Stages en direct">
                <span>{liveStageCount}</span>
                <small>sortie(s)</small>
              </div>
            </section>

            <div className="vc-companion-pgm-grid">
              <article className="vc-companion-pgm-cell vc-companion-pgm-cell-live">
                <div className="vc-companion-pgm-head">
                  <p className="vc-companion-section-label">
                    <Radio className="h-3.5 w-3.5 shrink-0 text-[var(--vc-live)]" strokeWidth={2} />
                    Antenne
                  </p>
                  {liveReference ? (
                    <StepperControls
                      disabled={transportBusy || previewLoading}
                      onPrev={() => void stepVerse('prev', liveReference, liveSongBase)}
                      onNext={() => void stepVerse('next', liveReference, liveSongBase)}
                    />
                  ) : null}
                </div>
                {liveState?.mode === 'verse' && liveState.verses.length > 0 ? (
                  <VerseCard
                    reference={liveReference ?? undefined}
                    verses={liveState.verses}
                    layout={liveState.layout}
                    variant="program"
                    compact
                  />
                ) : (
                  <p className="vc-companion-empty-state vc-companion-empty-state-card">
                    {liveState?.mode === 'black' ? 'Écran noir' : 'Rien à l’antenne'}
                  </p>
                )}
              </article>

              <article className="vc-companion-pgm-cell vc-companion-pgm-cell-preview">
                <div className="vc-companion-pgm-head">
                  <p className="vc-companion-section-label">
                    <Send className="h-3.5 w-3.5 shrink-0 text-[var(--vc-accent)]" strokeWidth={2} />
                    Préparé
                  </p>
                  {preview?.reference ? (
                    <StepperControls
                      disabled={transportBusy || previewLoading}
                      onPrev={() => void stepVerse('prev', preview.reference, previewSongBase)}
                      onNext={() => void stepVerse('next', preview.reference, previewSongBase)}
                    />
                  ) : null}
                </div>
                {previewLoading && !previewVerses ? (
                  <p className="vc-companion-empty-state vc-companion-empty-state-card">Chargement…</p>
                ) : (
                  <VerseCard
                    reference={preview?.reference}
                    verses={previewVerses ?? []}
                    layout={previewLayout}
                    variant="preview"
                    compact
                  />
                )}
                {previewError ? <p className="vc-companion-error">{previewError}</p> : null}
              </article>
            </div>

            {openSongId && auth.token ? (
              <CompanionSongSlides
                token={auth.token}
                songId={openSongId}
                previewSlide={preview?.song?.id === openSongId ? preview.song.slide : null}
                liveSlide={liveSong?.id === openSongId ? liveSong.slide : null}
                disabled={transportBusy || previewLoading}
                onPick={(slide, title) =>
                  void armPreview({
                    reference: title,
                    translation: '',
                    dual: preview?.song ? preview.dual : Boolean(liveSongBase?.dual),
                    song: { id: openSongId, slide },
                  })
                }
              />
            ) : null}

            <section className="vc-companion-actions">
              <p className="vc-companion-section-label">Transport</p>
              <div className="vc-companion-transport-grid">
                <button
                  type="button"
                  className="vc-companion-tile vc-companion-tile-accent"
                  disabled={transportBusy || queue.length === 0}
                  onClick={() => void runAction(() => companionNextInQueue(auth.token!), true)}
                >
                  <SkipForward className="h-5 w-5 shrink-0" strokeWidth={2} />
                  <span>Suivant</span>
                  {queue.length > 0 ? <span className="vc-companion-tile-badge">{queue.length}</span> : null}
                </button>
                <button
                  type="button"
                  className="vc-companion-tile"
                  disabled={transportBusy}
                  onClick={() => void runAction(() => companionFlip(auth.token!))}
                >
                  <ArrowLeftRight className="h-5 w-5 shrink-0" strokeWidth={2} />
                  <span>Basculer</span>
                </button>
                <button
                  type="button"
                  className="vc-companion-tile"
                  disabled={transportBusy}
                  onClick={() => void runAction(() => companionSetBlack(auth.token!), true)}
                >
                  <Moon className="h-5 w-5 shrink-0" strokeWidth={2} />
                  <span>Noir</span>
                </button>
                <button
                  type="button"
                  className="vc-companion-tile"
                  disabled={transportBusy}
                  onClick={() => void runAction(() => companionReset(auth.token!))}
                >
                  <RotateCcw className="h-5 w-5 shrink-0" strokeWidth={2} />
                  <span>Effacer</span>
                </button>
              </div>
              {actionError ? <p className="vc-companion-error">{actionError}</p> : null}
            </section>

            <p className="vc-companion-footer-text">
              {preview
                ? 'Confirmez l\'envoi avec le bouton ci-dessous.'
                : `${liveStageCount} sortie(s) en direct - transport immédiat`}
            </p>
          </div>
        ) : null}

        {activeTab === 'queue' ? (
          <div className="vc-companion-tab-panel">
            <div className="vc-companion-panel-head">
              <div>
                <p className="vc-companion-section-label">Déroulé</p>
                <p className="vc-companion-panel-subtitle">Touchez une tuile pour préparer le prochain envoi.</p>
              </div>
              <span className="vc-companion-queue-count">{queue.length}</span>
            </div>
            {queue.length === 0 ? (
              <p className="vc-companion-empty-state">Le déroulé est vide.</p>
            ) : (
              <ul className="vc-companion-result-grid">
                {queue.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`vc-companion-result-tile${preview?.reference === item.reference ? ' vc-companion-result-tile-active' : ''}`}
                      disabled={transportBusy || previewLoading}
                      onClick={() => handleArmQueueItem(item)}
                    >
                      <span className="vc-companion-queue-ref">{item.reference}</span>
                      <span className="vc-companion-search-snippet">{item.song ? 'Chant' : item.translation}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {activeTab === 'recents' ? (
          <div className="vc-companion-tab-panel">
            <div className="vc-companion-panel-head">
              <div>
                <p className="vc-companion-section-label">Récents</p>
                <p className="vc-companion-panel-subtitle">Rappelez un verset ou un chant déjà diffusé.</p>
              </div>
              <span className="vc-companion-queue-count">{history.length}</span>
            </div>
            {history.length === 0 ? (
              <p className="vc-companion-empty-state">Rien de récent.</p>
            ) : (
              <ul className="vc-companion-result-grid">
                {history.map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      className="vc-companion-result-tile"
                      disabled={transportBusy || previewLoading}
                      onClick={() => handleArmHistoryEntry(entry)}
                    >
                      <span className="vc-companion-search-ref">{entry.reference}</span>
                      <span className="vc-companion-search-snippet">
                        {entry.song ? 'Chant' : entry.translation} - {formatRelativeTime(entry.displayedAt)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {activeTab === 'search' ? (
          <div className="vc-companion-tab-panel">
            <section className="vc-companion-search-card">
              <p className="vc-companion-section-label">Versets et chants</p>
              <div className="vc-companion-lang-row">
                <div className="vc-companion-lang-field">
                  <span className="vc-companion-field-label">
                    <Languages className="h-3.5 w-3.5 inline shrink-0" strokeWidth={2} />
                    {' '}Traduction
                  </span>
                  <Combobox
                    value={translation}
                    onChange={setTranslation}
                    options={translationOptions}
                    ariaLabel="Traduction principale"
                    className="vc-companion-combobox"
                    fullWidth
                    searchable
                    searchPlaceholder="Rechercher une traduction…"
                  />
                </div>
                <label className="vc-companion-dual-toggle">
                  <input
                    type="checkbox"
                    checked={dualMode}
                    onChange={(event) => setDualMode(event.target.checked)}
                  />
                  <span>Bi-langue</span>
                </label>
              </div>
              {dualMode ? (
              <div className="vc-companion-lang-field">
                  <span className="vc-companion-field-label">Traduction secondaire</span>
                <Combobox
                    value={secondaryTranslation}
                  onChange={setSecondaryTranslation}
                  options={secondaryTranslationOptions}
                  ariaLabel="Traduction secondaire"
                  className="vc-companion-combobox"
                  fullWidth
                  searchable
                  searchPlaceholder="Rechercher une traduction…"
                />
              </div>
              ) : null}
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Référence, mot-clé ou titre de chant…"
                className="vc-companion-search-input"
              />
            </section>
            {auth.token ? (
              <CompanionSongResults
                token={auth.token}
                query={searchQuery}
                disabled={transportBusy || previewLoading}
                onPick={(song) => {
                  void armPreview({ reference: song.title, translation: '', dual: true, song: { id: song.id, slide: 0 } })
                  setActiveTab('control')
                }}
              />
            ) : null}
            {searchBusy ? <p className="vc-companion-empty-state">Recherche…</p> : null}
            {!searchBusy && searchQuery.trim().length >= 2 && searchResults.length === 0 ? (
              <p className="vc-companion-empty-state">Aucun verset trouvé.</p>
            ) : null}
            <ul className="vc-companion-result-grid">
              {searchResults.map((result) => (
                <li key={`${result.reference}-${result.translationCode}`}>
                  <button
                    type="button"
                    className="vc-companion-result-tile vc-companion-result-tile-wide"
                    disabled={transportBusy || previewLoading}
                    onClick={() => handleArmSearchResult(result)}
                  >
                    <span className="vc-companion-search-ref">{result.reference}</span>
                    <span className="vc-companion-search-snippet">{result.text}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </main>

      {preview ? (
        <div className="vc-companion-take-bar">
          <button
            type="button"
            className="vc-companion-take-btn vc-companion-take-cancel"
            disabled={takeBusy}
            onClick={clearPreview}
          >
            <X className="h-5 w-5 shrink-0" strokeWidth={2} />
            <span>Annuler</span>
          </button>
          <button
            type="button"
            className="vc-companion-take-btn vc-companion-take-send"
            disabled={takeBusy || previewLoading}
            onClick={() => void takePreview()}
          >
            <Send className="h-5 w-5 shrink-0" strokeWidth={2} />
            <span>{takeBusy ? 'Envoi…' : 'Envoyer'}</span>
          </button>
        </div>
      ) : null}

      <nav className="vc-companion-tabs" aria-label="Navigation compagnon">
        <button
          type="button"
          className={`vc-companion-tab${activeTab === 'control' ? ' vc-companion-tab-active' : ''}`}
          onClick={() => setActiveTab('control')}
        >
          <LayoutGrid className="h-5 w-5" strokeWidth={2} />
          <span>Contrôle</span>
        </button>
        <button
          type="button"
          className={`vc-companion-tab${activeTab === 'queue' ? ' vc-companion-tab-active' : ''}`}
          onClick={() => setActiveTab('queue')}
        >
          <ListOrdered className="h-5 w-5" strokeWidth={2} />
          <span>Déroulé</span>
          {queue.length > 0 ? <span className="vc-companion-tab-badge">{queue.length}</span> : null}
        </button>
        <button
          type="button"
          className={`vc-companion-tab${activeTab === 'search' ? ' vc-companion-tab-active' : ''}`}
          onClick={() => setActiveTab('search')}
        >
          <Search className="h-5 w-5" strokeWidth={2} />
          <span>Chercher</span>
        </button>
        <button
          type="button"
          className={`vc-companion-tab${activeTab === 'recents' ? ' vc-companion-tab-active' : ''}`}
          onClick={() => setActiveTab('recents')}
        >
          <History className="h-5 w-5" strokeWidth={2} />
          <span>Récents</span>
        </button>
      </nav>
    </div>
  )
}
