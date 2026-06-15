import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Languages, Radio, Search } from 'lucide-react'
import type { BookTreeItem, DisplayState, HistoryEntry, QueuedVerse, SearchResult, ServiceAgenda, ServiceAgendaSummary, ThemeDraft, ThemePreset, VerseResult } from '@verse-cast/shared'
import { isVerseInQueue, looksLikeReference, parseReference, queueToAgendaItems, VERSE_CAST_API_PORT } from '@verse-cast/shared'
import { ActionBar } from '../components/ActionBar'
import { AgendaPanel } from '../components/AgendaPanel'
import { BrowsePanel } from '../components/BrowsePanel'
import { CollapsiblePane } from '../components/CollapsiblePane'
import { Combobox } from '../components/Combobox'
import { DesktopTitleBar } from '../components/DesktopTitleBar'
import { HistoryPanel } from '../components/HistoryPanel'
import { LivePreview } from '../components/LivePreview'
import { BroadcastLinksPanel } from '../components/BroadcastLinksPanel'
import { NdiStatusBadge } from '../components/NdiStatusBadge'
import { PendingVersePanel } from '../components/PendingVersePanel'
import { PreferencesButton } from '../components/PreferencesButton'
import { PreferencesModal } from '../components/preferences/PreferencesModal'
import type { PreferencesSection } from '../components/preferences/types'
import { useVerseCastDesktop } from '../hooks/useVerseCastDesktop'
import { useIntegratedTitleBar } from '../hooks/useVerseCastDesktop'
import { QueuePanel } from '../components/QueuePanel'
import { SearchBar } from '../components/SearchBar'
import { SearchResults } from '../components/SearchResults'
import { ThemeSwitcher } from '../components/ThemeSwitcher'
import { StagesPanel } from '../components/StagesPanel'
import { StageProjectionModal } from '../components/StageProjectionModal'
import { Toast } from '../components/Toast'
import { useLiveOutputGate } from '../hooks/useLiveOutputGate'
import { useDesktopDisplays } from '../hooks/useDesktopDisplays'
import { useDisplayState } from '../hooks/useDisplayState'
import { useStageActions } from '../hooks/useStages'
import { usePendingVerse } from '../hooks/usePendingVerse'
import {
  isVerseOnAir,
  queueItemToSearchResult,
  resolveSelectionDisplay,
  type VerseSelectionOptions,
  verseTranslationCode,
} from '../lib/verse-utils'
import {
  addToQueue,
  clearQueue,
  deleteAgenda,
  displayNextInQueue,
  displayReference,
  downloadAgendaFile,
  fetchAgenda,
  fetchAgendas,
  fetchBooks,
  fetchChapter,
  fetchHistory,
  fetchQueue,
  fetchThemes,
  fetchTranslations,
  flipDisplay,
  importAgendaFile,
  loadAgendaIntoQueue,
  removeFromQueue,
  reorderQueue,
  resetDisplay,
  saveAgenda,
  searchVerses,
  searchVersesAll,
  setActiveTheme,
  setBlackMode,
  updateAgenda,
} from '../lib/api'

function displayOptions(dual: boolean, secondaryTranslation: string) {
  return dual ? { dual: true, secondaryTranslation } : {}
}

export function ControlPage() {
  const navigate = useNavigate()
  const {
    state,
    connected,
    queue,
    history,
    setQueue,
    setHistory,
    registry,
    stageStates,
    refreshStages,
    previewStageId,
  } = useDisplayState('control')
  const stages = registry?.stages ?? []
  const liveStageIds = registry?.liveStageIds ?? []
  const {
    updateStageConfig,
    addStage,
    removeStage,
    setPreview,
    setLiveStages,
  } = useStageActions(refreshStages)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const [translations, setTranslations] = useState<Array<{ code: string; name: string }>>([])
  const [translation, setTranslation] = useState('LSG')
  const [dualMode, setDualMode] = useState(false)
  const [secondaryTranslation, setSecondaryTranslation] = useState('KWK')
  const [themePresets, setThemePresets] = useState<ThemePreset[]>([])
  const [activeThemeId, setActiveThemeId] = useState('default')
  const [themeDraft, setThemeDraft] = useState<ThemeDraft | null>(null)

  const [searchAllTranslations, setSearchAllTranslations] = useState(false)

  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [selectedVerse, setSelectedVerse] = useState<SearchResult | VerseResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [books, setBooks] = useState<BookTreeItem[]>([])
  const [apiError, setApiError] = useState<string | null>(null)
  const [selectedBook, setSelectedBook] = useState<BookTreeItem | null>(null)
  const [selectedChapter, setSelectedChapter] = useState<number | null>(null)
  const [chapterVerses, setChapterVerses] = useState<VerseResult[]>([])
  const [prefsOpen, setPrefsOpen] = useState(false)
  const [prefsSection, setPrefsSection] = useState<PreferencesSection>('general')
  const [selectedQueueId, setSelectedQueueId] = useState<string | null>(null)
  const [selectionOptions, setSelectionOptions] = useState<VerseSelectionOptions | null>(null)
  const { liveOutputEnabled, toggleLiveOutput } = useLiveOutputGate(false)
  const desktop = useVerseCastDesktop()
  const { isDesktop } = useDesktopDisplays()
  const [projectionModalOpen, setProjectionModalOpen] = useState(false)
  const [projectionStageId, setProjectionStageId] = useState<string | undefined>()
  const [queueDuplicateShake, setQueueDuplicateShake] = useState<{
    source: 'toolbar' | 'pending' | string
    token: number
  } | null>(null)
  const [agendas, setAgendas] = useState<ServiceAgendaSummary[]>([])
  const [selectedAgenda, setSelectedAgenda] = useState<ServiceAgenda | null>(null)
  const [agendaToast, setAgendaToast] = useState<{ message: string; tone: 'success' | 'error' | 'info' } | null>(
    null,
  )

  async function reloadAgendas() {
    const data = await fetchAgendas()
    setAgendas(data.agendas)
  }

  function showAgendaToast(message: string, tone: 'success' | 'error' | 'info' = 'info') {
    setAgendaToast({ message, tone })
    window.setTimeout(() => setAgendaToast(null), 4000)
  }

  async function reloadThemes() {
    const data = await fetchThemes()
    setThemePresets(data.presets)
    setActiveThemeId(data.activeThemeId)
    setThemeDraft(data.themeDraft ?? null)
  }

  useEffect(() => {
    fetchTranslations()
      .then((data) => {
        setTranslations(data)
        setApiError(null)
      })
      .catch(() => {
        setApiError(
          'Serveur API indisponible. Fermez les autres instances VerseCast, exécutez npm run ports:free, puis relancez npm run dev:desktop.',
        )
      })
    reloadThemes().catch(console.error)
    fetchQueue().then((data) => setQueue(data.queue)).catch(console.error)
    fetchHistory().then((data) => setHistory(data.history)).catch(console.error)
    reloadAgendas().catch(console.error)
  }, [setQueue, setHistory])

  useEffect(() => {
    if (!desktop?.onOpenPreferences) return
    return desktop.onOpenPreferences((section) => {
      setPrefsSection(section)
      setPrefsOpen(true)
    })
  }, [desktop])

  function openProjectionModal(stageId?: string) {
    setProjectionStageId(stageId ?? previewStageId)
    setProjectionModalOpen(true)
  }

  useEffect(() => {
    fetchBooks(translation)
      .then((data) => {
        setBooks(data)
        if (data.length > 0) setApiError(null)
      })
      .catch(() => {
        setBooks([])
        setApiError(
          `Impossible de charger les livres et versets. Le serveur sur le port ${VERSE_CAST_API_PORT} ne répond pas.`,
        )
      })
    setSelectedBook(null)
    setSelectedChapter(null)
    setChapterVerses([])
  }, [translation])

  useEffect(() => {
    if (!query.trim()) {
      setResults([])
      setSelectedIndex(0)
      setSelectedVerse(null)
      setSearchError(null)
      setLoading(false)
      return
    }

    let cancelled = false

    const timer = window.setTimeout(async () => {
      setLoading(true)
      try {
        const data = searchAllTranslations
          ? await searchVersesAll(query.trim())
          : await searchVerses(query.trim(), translation)
        if (cancelled) return

        setResults(data)
        setSelectedIndex(0)
        if (data[0]) setSelectedVerse(data[0])
        else setSelectedVerse(null)

        if (data.length === 0) {
          if (looksLikeReference(query) && !parseReference(query)) {
            setSearchError('Format attendu : Jean 3:16 ou Jean 3:16-18')
          } else if (looksLikeReference(query)) {
            setSearchError('Référence introuvable dans cette traduction.')
          } else {
            setSearchError('Aucun résultat pour cette recherche.')
          }
        } else {
          setSearchError(null)
        }
      } catch (error) {
        if (cancelled) return
        console.error(error)
        setResults([])
        setSelectedVerse(null)
        const message = error instanceof Error ? error.message : 'Erreur de recherche.'
        setSearchError(message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, looksLikeReference(query) ? 0 : 250)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query, translation, searchAllTranslations])

  const { pendingPreview, loading: pendingLoading, error: pendingError } = usePendingVerse(
    selectedVerse,
    translation,
    dualMode,
    secondaryTranslation,
    selectionOptions,
  )

  const pendingOnAir = useMemo(() => {
    if (!selectedVerse) return false
    const { translationCode } = resolveSelectionDisplay(
      selectedVerse,
      translation,
      dualMode,
      secondaryTranslation,
      selectionOptions,
    )
    return isVerseOnAir(state, selectedVerse.reference, translationCode)
  }, [selectedVerse, state, translation, dualMode, secondaryTranslation, selectionOptions])

  const pendingState = useMemo((): DisplayState | null => {
    if (!pendingPreview) return null
    return {
      mode: 'verse',
      layout: pendingPreview.layout,
      verses: pendingPreview.verses,
      theme: state.theme,
    }
  }, [pendingPreview, state.theme])

  const showPendingPreview = Boolean(
    selectedVerse && pendingState && (!pendingOnAir || !liveOutputEnabled),
  )

  const activateVerse = useCallback(
    async (
      verse: SearchResult | VerseResult,
      opts?: {
        selection?: VerseSelectionOptions | null
        queueId?: string | null
        syncResults?: boolean
      },
    ) => {
      const nextSelection = opts?.selection ?? null
      const { translationCode, dual, secondaryTranslation: secondary } = resolveSelectionDisplay(
        verse,
        translation,
        dualMode,
        secondaryTranslation,
        nextSelection,
      )

      setSelectedVerse(verse)
      setSelectionOptions(nextSelection)
      setSelectedQueueId(opts?.queueId ?? null)
      setQuery(verse.reference)
      if (opts?.syncResults) {
        setResults([{ ...verse, snippet: 'snippet' in verse ? verse.snippet : verse.text }])
        setSelectedIndex(0)
      }
      setSearchError(null)

      if (!liveOutputEnabled) return

      setBusy(true)
      try {
        await displayReference(verse.reference, translationCode, {
          dual,
          secondaryTranslation: secondary,
        })
      } catch (error) {
        console.error(error)
        setSearchError(error instanceof Error ? error.message : 'Impossible d\'afficher ce verset.')
      } finally {
        setBusy(false)
      }
    },
    [translation, dualMode, secondaryTranslation, liveOutputEnabled],
  )

  const attemptAddVerseToQueue = useCallback(
    async (
      reference: string,
      translationCode: string,
      source: 'toolbar' | 'pending' | string,
    ) => {
      if (isVerseInQueue(reference, queue)) {
        setQueueDuplicateShake({ source, token: Date.now() })
        return
      }

      setBusy(true)
      try {
        const data = await addToQueue(
          reference,
          translationCode,
          dualMode,
          dualMode ? secondaryTranslation : undefined,
        )
        setQueue(data.queue)
      } catch (error) {
        if (error instanceof Error && error.message.includes('déjà dans la file')) {
          setQueueDuplicateShake({ source, token: Date.now() })
          return
        }
        console.error(error)
      } finally {
        setBusy(false)
      }
    },
    [dualMode, secondaryTranslation, setQueue, queue],
  )

  const handleQueueForVerse = useCallback(
    async (verse: SearchResult | VerseResult) => {
      const code = verseTranslationCode(verse, translation)
      await attemptAddVerseToQueue(verse.reference, code, verse.reference)
    },
    [translation, attemptAddVerseToQueue],
  )

  const handleClearPending = useCallback(() => {
    setSelectedVerse(null)
    setSelectedIndex(0)
    setSelectedQueueId(null)
    setSelectionOptions(null)
  }, [])

  const handleAddToQueue = useCallback(
    async (source: 'toolbar' | 'pending' = 'toolbar') => {
      if (!selectedVerse) return
      const code = verseTranslationCode(selectedVerse, translation)
      await attemptAddVerseToQueue(selectedVerse.reference, code, source)
    },
    [selectedVerse, translation, attemptAddVerseToQueue],
  )

  const handleQueueItemSelect = useCallback(
    (item: QueuedVerse) => {
      void activateVerse(queueItemToSearchResult(item), {
        selection: {
          translationCode: item.translation,
          dual: item.dual,
          secondaryTranslation: item.secondaryTranslation,
        },
        queueId: item.id,
      })
    },
    [activateVerse],
  )

  const handleNextInQueue = useCallback(async () => {
    setBusy(true)
    try {
      const data = await displayNextInQueue()
      if (data.queue) setQueue(data.queue)
    } catch (error) {
      console.error(error)
    } finally {
      setBusy(false)
    }
  }, [setQueue])

  const handleRemoveFromQueue = useCallback(
    async (id: string) => {
      try {
        const data = await removeFromQueue(id)
        setQueue(data.queue)
      } catch (error) {
        console.error(error)
      }
    },
    [setQueue],
  )

  const handleHistorySelect = useCallback(
    async (entry: HistoryEntry) => {
      setBusy(true)
      try {
        await displayReference(entry.reference, entry.translation)
        setQuery(entry.reference)
      } catch (error) {
        console.error(error)
      } finally {
        setBusy(false)
      }
    },
    [],
  )

  const handleThemeChange = useCallback(async (themeId: string) => {
    try {
      await setActiveTheme(themeId)
      setActiveThemeId(themeId)
      await reloadThemes()
    } catch (error) {
      console.error(error)
    }
  }, [])

  const handleBlack = useCallback(async () => {
    setBusy(true)
    try {
      await setBlackMode()
    } finally {
      setBusy(false)
    }
  }, [])

  const handleReset = useCallback(async () => {
    setBusy(true)
    try {
      await resetDisplay()
    } finally {
      setBusy(false)
    }
  }, [])

  const handleFlip = useCallback(async () => {
    setBusy(true)
    try {
      await flipDisplay()
    } finally {
      setBusy(false)
    }
  }, [])

  const handleClearQueue = useCallback(async () => {
    try {
      const data = await clearQueue()
      setQueue(data.queue)
    } catch (error) {
      console.error(error)
    }
  }, [setQueue])

  const handleReorderQueue = useCallback(
    async (ids: string[]) => {
      try {
        const data = await reorderQueue(ids)
        setQueue(data.queue)
      } catch (error) {
        console.error(error)
      }
    },
    [setQueue],
  )

  const handleSelectAgenda = useCallback(async (id: string) => {
    try {
      const data = await fetchAgenda(id)
      setSelectedAgenda(data.agenda)
    } catch (error) {
      console.error(error)
      showAgendaToast('Impossible de charger cet agenda.', 'error')
    }
  }, [])

  const handleSaveAgenda = useCallback(
    async (name: string, items: ReturnType<typeof queueToAgendaItems>, description?: string) => {
      setBusy(true)
      try {
        const data = await saveAgenda(name, items, description)
        await reloadAgendas()
        setSelectedAgenda(data.agenda)
        showAgendaToast(`Agenda « ${data.agenda.name} » enregistré.`, 'success')
      } catch (error) {
        console.error(error)
        showAgendaToast(
          error instanceof Error ? error.message : 'Erreur lors de l\'enregistrement.',
          'error',
        )
      } finally {
        setBusy(false)
      }
    },
    [],
  )

  const handleUpdateAgenda = useCallback(
    async (
      id: string,
      patch: { name?: string; description?: string; items?: ReturnType<typeof queueToAgendaItems> },
    ) => {
      setBusy(true)
      try {
        const data = await updateAgenda(id, patch)
        await reloadAgendas()
        setSelectedAgenda(data.agenda)
        showAgendaToast(`Agenda « ${data.agenda.name} » mis à jour.`, 'success')
      } catch (error) {
        console.error(error)
        showAgendaToast(
          error instanceof Error ? error.message : 'Erreur lors de la mise à jour.',
          'error',
        )
      } finally {
        setBusy(false)
      }
    },
    [],
  )

  const handleDeleteAgenda = useCallback(async (id: string) => {
    setBusy(true)
    try {
      await deleteAgenda(id)
      await reloadAgendas()
      setSelectedAgenda((current) => (current?.id === id ? null : current))
      showAgendaToast('Agenda supprimé.', 'success')
    } catch (error) {
      console.error(error)
      showAgendaToast('Impossible de supprimer cet agenda.', 'error')
    } finally {
      setBusy(false)
    }
  }, [])

  const handleLoadAgenda = useCallback(
    async (id: string) => {
      setBusy(true)
      try {
        const data = await loadAgendaIntoQueue(id)
        setQueue(data.queue)
        setSelectedQueueId(null)
        if (data.message) {
          showAgendaToast(data.message, 'info')
        } else {
          showAgendaToast('Agenda chargé dans la file d\'attente.', 'success')
        }
      } catch (error) {
        console.error(error)
        showAgendaToast('Impossible de charger cet agenda.', 'error')
      } finally {
        setBusy(false)
      }
    },
    [setQueue],
  )

  const handleImportAgenda = useCallback(async (payload: unknown) => {
    setBusy(true)
    try {
      const data = await importAgendaFile(payload)
      await reloadAgendas()
      setSelectedAgenda(data.agenda)
      showAgendaToast(`Agenda « ${data.agenda.name} » importé.`, 'success')
    } catch (error) {
      console.error(error)
      showAgendaToast(
        error instanceof Error ? error.message : 'Fichier d\'agenda invalide.',
        'error',
      )
    } finally {
      setBusy(false)
    }
  }, [])

  const handleExportAgenda = useCallback((agenda: ServiceAgenda) => {
    downloadAgendaFile(agenda)
    showAgendaToast(`Agenda exporté : ${agenda.name}.versecast-agenda.json`, 'success')
  }, [])

  const activeVerseRef = useMemo(
    () => (state.mode === 'verse' && state.verses[0] ? state.verses[0].reference : null),
    [state.mode, state.verses],
  )

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const inInput =
        event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement

      if (inInput && event.target === searchInputRef.current) {
        if (event.key === 'Enter' && event.shiftKey) {
          event.preventDefault()
          if (selectedVerse) void handleAddToQueue()
          return
        }
        if (event.key === 'Enter') {
          event.preventDefault()
          if (liveOutputEnabled && selectedVerse) {
            void activateVerse(selectedVerse, { selection: selectionOptions, queueId: selectedQueueId })
          }
          return
        }
        if (event.key.toLowerCase() === 'b') return
      }

      if (!inInput && event.key === 'Enter' && selectedVerse && liveOutputEnabled) {
        event.preventDefault()
        void activateVerse(selectedVerse, { selection: selectionOptions, queueId: selectedQueueId })
        return
      }

      if (event.key === 'ArrowDown' && results.length > 0) {
        event.preventDefault()
        const next = Math.min(selectedIndex + 1, results.length - 1)
        setSelectedIndex(next)
        void activateVerse(results[next]!)
        return
      }

      if (event.key === 'ArrowUp' && results.length > 0) {
        event.preventDefault()
        const prev = Math.max(selectedIndex - 1, 0)
        setSelectedIndex(prev)
        void activateVerse(results[prev]!)
        return
      }

      if (event.key.toLowerCase() === 'q' && !event.ctrlKey && !event.metaKey) {
        event.preventDefault()
        void handleAddToQueue()
        return
      }

      if (event.key.toLowerCase() === 'n' && !event.ctrlKey && !event.metaKey) {
        event.preventDefault()
        void handleNextInQueue()
        return
      }

      if (event.key.toLowerCase() === 'b' && !event.ctrlKey && !event.metaKey) {
        event.preventDefault()
        void handleBlack()
        return
      }

      if (event.key === 'Escape' && !inInput) {
        event.preventDefault()
        void handleBlack()
        return
      }

      if (event.key === ' ' && !inInput) {
        event.preventDefault()
        void handleNextInQueue()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    handleAddToQueue,
    handleBlack,
    handleNextInQueue,
    activateVerse,
    results,
    selectedIndex,
    selectedVerse,
    liveOutputEnabled,
    selectionOptions,
    selectedQueueId,
  ])

  function handleBrowseBack() {
    if (selectedChapter) {
      setSelectedChapter(null)
      setChapterVerses([])
      return
    }
    if (selectedBook) {
      setSelectedBook(null)
    }
  }

  function handleNavigateBooks() {
    setSelectedBook(null)
    setSelectedChapter(null)
    setChapterVerses([])
  }

  function handleNavigateBook() {
    setSelectedChapter(null)
    setChapterVerses([])
  }

  async function handleSelectBook(book: BookTreeItem) {
    setSelectedBook(book)
    setSelectedChapter(null)
    setChapterVerses([])
  }

  async function handleSelectChapter(chapter: number) {
    if (!selectedBook) return
    setSelectedChapter(chapter)
    const verses = await fetchChapter(translation, selectedBook.order, chapter)
    setChapterVerses(verses)
  }

  async function handleSelectBrowseVerse(verse: VerseResult) {
    void activateVerse(verse, { syncResults: true })
  }

  const showIntegratedTitleBar = useIntegratedTitleBar()

  return (
    <div className={`vc-app-frame${showIntegratedTitleBar ? ' vc-app-frame-with-titlebar' : ''}`}>
      <DesktopTitleBar />
      <div className="vc-shell">
      <header className="vc-deck-header">
        <div className="vc-deck-bar">
          <div className="vc-deck-status">
            <div className="vc-brand-mark vc-brand-mark-compact" title="VerseCast NDI">
              <Radio className="h-3.5 w-3.5" strokeWidth={2} />
            </div>
            <span
              className={`vc-live-pill vc-live-pill-compact ${connected ? 'vc-live-pill-on' : 'vc-live-pill-off'}`}
              title={connected ? 'Connecté en direct' : 'Hors ligne'}
            >
              <span className="vc-live-dot" />
              <span className="vc-pill-label">{connected ? 'Live' : 'Hors ligne'}</span>
            </span>
          </div>

          <div className="vc-deck-find">
            <NdiStatusBadge />
            <BroadcastLinksPanel
              onOpenPreferences={(section) => {
                setPrefsSection(section)
                setPrefsOpen(true)
              }}
            />
            <div className="vc-deck-search">
            <SearchBar
              value={query}
              onChange={setQuery}
              onSubmit={() => {
                if (liveOutputEnabled && selectedVerse) {
                  void activateVerse(selectedVerse, { selection: selectionOptions, queueId: selectedQueueId })
                }
              }}
              suggestions={books}
              onSelectSuggestion={(book) => {
                setSelectedBook(book)
                setQuery(`${book.nameFr} `)
                searchInputRef.current?.focus()
              }}
              inputRef={searchInputRef}
              error={searchError}
            />
            </div>
          </div>

          <div className="vc-deck-ops">
            <div className="vc-deck-ops-rail">
            <Combobox
              value={translation}
              onChange={setTranslation}
              ariaLabel="Traduction principale"
              className="vc-combobox-compact vc-deck-lang-combo"
              leadingIcon={<Languages className="h-3.5 w-3.5" strokeWidth={2} />}
              options={translations.map((item) => ({
                value: item.code,
                label: item.code,
                description: item.name,
              }))}
            />

            <ActionBar
              onQueue={() => void handleAddToQueue('toolbar')}
              onReset={() => void handleReset()}
              onFlip={() => void handleFlip()}
              canQueue={Boolean(selectedVerse) && !pendingLoading}
              busy={busy}
              liveOutputEnabled={liveOutputEnabled}
              onToggleLiveOutput={toggleLiveOutput}
              liveStageCount={liveOutputEnabled ? liveStageIds.length : 0}
              queueShakeToken={
                queueDuplicateShake?.source === 'toolbar' ? queueDuplicateShake.token : undefined
              }
            />

            <ThemeSwitcher />

            <PreferencesButton
              active={prefsOpen}
              onClick={(section) => {
                setPrefsSection(section ?? 'general')
                setPrefsOpen(true)
              }}
            />
            </div>
          </div>
        </div>
      </header>

      {prefsOpen ? (
        <PreferencesModal
          open={prefsOpen}
          initialSection={prefsSection}
          onClose={() => setPrefsOpen(false)}
          dualMode={dualMode}
          secondaryTranslation={secondaryTranslation}
          translations={translations}
          onDualToggle={setDualMode}
          onSecondaryChange={setSecondaryTranslation}
          themePresets={themePresets}
          activeThemeId={activeThemeId}
          onThemeChange={(themeId) => void handleThemeChange(themeId)}
          searchAllTranslations={searchAllTranslations}
          onSearchAllChange={setSearchAllTranslations}
          translation={translation}
          onTranslationChange={setTranslation}
        />
      ) : null}

      {projectionModalOpen ? (
        <StageProjectionModal
          open={projectionModalOpen}
          initialStageId={projectionStageId}
          stages={stages}
          onClose={() => setProjectionModalOpen(false)}
          onProjected={() => void refreshStages()}
        />
      ) : null}

      {apiError && <div className="vc-alert">{apiError}</div>}

      <main className="vc-workspace">
        <section className="vc-panel">
          <BrowsePanel
            books={books}
            selectedBook={selectedBook}
            selectedChapter={selectedChapter}
            chapterVerses={chapterVerses}
            activeVerseRef={activeVerseRef}
            onSelectBook={(book) => void handleSelectBook(book)}
            onSelectChapter={(chapter) => void handleSelectChapter(chapter)}
            onSelectVerse={(verse) => void handleSelectBrowseVerse(verse)}
            onQueueVerse={(verse) => void handleQueueForVerse(verse)}
            busy={busy}
            queueDuplicateShake={queueDuplicateShake}
            onBack={handleBrowseBack}
            onNavigateBooks={handleNavigateBooks}
            onNavigateBook={handleNavigateBook}
          />
        </section>

        <aside className="vc-panel vc-panel-live">
          <LivePreview
            state={state}
            connected={connected}
            onBlack={() => void handleBlack()}
            busy={busy}
            pendingState={pendingState}
            pendingLoading={pendingLoading}
            showPending={showPendingPreview}
            previewOnly={!liveOutputEnabled}
            stages={stages}
            stageStates={stageStates}
            previewStageId={previewStageId}
            onSelectPreviewStage={(stageId) => void setPreview(stageId)}
          />
          <StagesPanel
            stages={stages}
            stageStates={stageStates}
            themePresets={themePresets}
            previewStageId={previewStageId}
            liveStageIds={liveStageIds}
            translations={translations}
            busy={busy}
            onSetPreview={(stageId) => void setPreview(stageId)}
            onToggleLive={(stageId, enabled) => {
              const next = enabled
                ? [...new Set([...liveStageIds, stageId])]
                : liveStageIds.filter((id) => id !== stageId)
              void setLiveStages(next)
              void updateStageConfig(stageId, { enabled })
            }}
            onUpdateStage={(stageId, patch) => void updateStageConfig(stageId, patch)}
            onCreateStage={(name) => void addStage(name, previewStageId)}
            onDeleteStage={(stageId) => void removeStage(stageId)}
            onCustomizeStage={(stageId) => {
              void setPreview(stageId)
              navigate(`/designer?stage=${encodeURIComponent(stageId)}`)
            }}
            onOpenProjection={isDesktop ? openProjectionModal : undefined}
            isDesktop={isDesktop}
          />
        </aside>

        <section className="vc-panel flex flex-col">
          <CollapsiblePane id="panel-results" className="vc-collapsible-pane-primary">
            <CollapsiblePane.Header className="vc-panel-header">
              <div className="vc-panel-title">
                <Search className="h-4 w-4 text-[var(--vc-accent)]" strokeWidth={2} />
                Résultats
              </div>
              <span className="font-mono text-xs text-[var(--vc-text-faint)]">
                {results.length} trouvé(s)
              </span>
            </CollapsiblePane.Header>
            <CollapsiblePane.Body className="vc-results-pane-body">
              {selectedVerse ? (
                <PendingVersePanel
                  verse={selectedVerse}
                  verses={pendingPreview?.verses ?? null}
                  loading={pendingLoading}
                  error={pendingError}
                  onAir={pendingOnAir}
                  busy={busy}
                  liveOutputEnabled={liveOutputEnabled}
                  fallbackTranslation={translation}
                  onQueue={() => void handleAddToQueue('pending')}
                  onClear={handleClearPending}
                  queueShakeToken={
                    queueDuplicateShake?.source === 'pending' ? queueDuplicateShake.token : undefined
                  }
                />
              ) : null}
              <div className="vc-search-results-scroll vc-scroll">
                <SearchResults
                  results={results}
                  selectedIndex={selectedIndex}
                  pendingReference={selectedVerse?.reference ?? null}
                  liveOutputEnabled={liveOutputEnabled}
                  onSelect={(result, index) => {
                    setSelectedIndex(index)
                    void activateVerse(result)
                  }}
                  onQueue={(result) => void handleQueueForVerse(result)}
                  loading={loading}
                  busy={busy}
                  queueDuplicateShake={queueDuplicateShake}
                />
              </div>
            </CollapsiblePane.Body>
          </CollapsiblePane>
          <AgendaPanel
            agendas={agendas}
            selectedAgenda={selectedAgenda}
            queue={queue}
            busy={busy}
            onRefresh={() => void reloadAgendas()}
            onSelect={(id) => void handleSelectAgenda(id)}
            onSaveNew={(name, items, description) => handleSaveAgenda(name, items, description)}
            onUpdate={(id, patch) => handleUpdateAgenda(id, patch)}
            onDelete={(id) => handleDeleteAgenda(id)}
            onLoad={(id) => handleLoadAgenda(id)}
            onImport={(payload) => handleImportAgenda(payload)}
            onExport={handleExportAgenda}
          />
          <QueuePanel
            queue={queue}
            selectedId={selectedQueueId}
            onSelect={(item) => handleQueueItemSelect(item)}
            onNext={() => void handleNextInQueue()}
            onRemove={(id) => void handleRemoveFromQueue(id)}
            onClear={() => void handleClearQueue()}
            onReorder={(ids) => void handleReorderQueue(ids)}
            busy={busy}
          />
          <HistoryPanel history={history} onSelect={(entry) => void handleHistorySelect(entry)} />
        </section>
      </main>

      <footer className="vc-shortcuts">
        <span>
          <kbd>Live</kbd> Diffusion globale
        </span>
        <span>
          <kbd>Q</kbd> File
        </span>
        <span>
          <kbd>Espace</kbd> Suivant (file)
        </span>
        <span>
          <kbd>Échap</kbd> Kache écran
        </span>
        <span>
          <kbd>Q</kbd> File
        </span>
        <span>
          <kbd>N</kbd> Suivant
        </span>
        <span>
          <kbd>B</kbd> Kache écran
        </span>
        <span>
          <kbd>Ctrl+K</kbd> Recherche
        </span>
      </footer>

      {agendaToast ? <Toast message={agendaToast.message} tone={agendaToast.tone} /> : null}
    </div>
    </div>
  )
}
