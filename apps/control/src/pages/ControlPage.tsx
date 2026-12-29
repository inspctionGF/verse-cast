import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { BookOpen, LayoutGrid, ShieldCheck, Eraser, Eye, Frame, ImageOff, MonitorUp, Radio, Settings2, TriangleAlert, WifiOff, X } from 'lucide-react'
import type {
  BookTreeItem,
  DisplayState,
  DisplayTransition,
  HistoryEntry,
  MediaLayer,
  QueuedVerse,
  SearchResult,
  Song,
  SongCue,
  SongInput,
  ThemePreset,
  Translation,
  VerseResult,
} from '@verse-cast/shared'
import {
  acceptsMedia,
  activeOverlay,
  findSectionSlide,
  SONG_SECTIONS,
  type SongSectionId,
  getBookByOrder,
  cardLabel,
  cardVerses,
  isVerseInQueue,
  moveSongSlide,
  songLimitsOf,
  songOutputs,
  type SongLimits,
  planService,
  SERVICE_TEMPLATES,
  serviceToTimerSteps,
  suggestUniqueAgendaName,
  type AgendaVerseItem,
  type ServiceAgendaSummary,
  normalizeThemeConfig,
  resolveStageContentOverride,
  resolveSongContent,
  selectSongVerses,
} from '@verse-cast/shared'
import { useAppPanels } from '../components/AppPanels'
import { BroadcastLinksPanel } from '../components/BroadcastLinksPanel'
import { Combobox } from '../components/Combobox'
import { DesktopTitleBar } from '../components/DesktopTitleBar'
import { Inspector, type InspectorContent } from '../components/regie/Inspector'
import { MediaPanel } from '../components/regie/MediaPanel'
import { Monitor } from '../components/regie/Monitor'
import { Multiview } from '../components/regie/Multiview'
import { useOnboardingTour } from '../components/onboarding/OnboardingProvider'
import { useOnboarding } from '../components/onboarding/useOnboarding'
import { WhatsNew } from '../components/onboarding/WhatsNew'
import { Navigator, type NavigatorTab } from '../components/regie/Navigator'
import { Omnibox, type OmniboxCommand } from '../components/regie/Omnibox'
import { OutputsMatrix } from '../components/regie/OutputsMatrix'
import { OutputsPreview } from '../components/regie/OutputsPreview'
import { RundownStrip } from '../components/regie/RundownStrip'
import { HistoryList } from '../components/regie/HistoryList'
import { ServiceClock } from '../components/regie/ServiceClock'
import { ServiceTimer } from '../components/regie/ServiceTimer'
import { ShortcutsDialog } from '../components/regie/ShortcutsDialog'
import { SlideGrid, type Slide } from '../components/regie/SlideGrid'
import { AutoplayControl, type AutoplaySettings } from '../components/regie/AutoplayControl'
import { ReadinessDialog } from '../components/regie/ReadinessDialog'
import { TargetBar, targetableStages, toggleTarget } from '../components/regie/TargetBar'
import { TakeBlock } from '../components/regie/TakeBlock'
import { TransportBar } from '../components/regie/TransportBar'
import { SongsPanel } from '../components/regie/SongsPanel'
import { ImportDialog, type ImportTab } from '../components/regie/ImportDialog'
import { StageProjectionModal } from '../components/StageProjectionModal'
import { StudioLayoutToggles } from '../components/studio/StudioLayoutToggles'
import { StudioStatusBar } from '../components/studio/StudioStatusBar'
import { StudioWorkspace } from '../components/studio/StudioWorkspace'
import { ThemeSwitcher } from '../components/ThemeSwitcher'
import { Toast } from '../components/Toast'
import { Tooltip } from '../components/Tooltip'
import { UpdateButton } from '../components/UpdateDialog'
import {
  StudioLayoutProvider,
  useStudioLayout,
  useStudioLayoutActions,
  type StudioWorkspaceId,
} from '../contexts/StudioLayoutContext'
import { useAgendas } from '../hooks/useAgendas'
import { useAppTheme } from '../hooks/useAppTheme'
import { useDeckSettings } from '../hooks/useDeckSettings'
import { useDisplayState } from '../hooks/useDisplayState'
import { useLiveOutputGate } from '../hooks/useLiveOutputGate'
import { usePendingVerse } from '../hooks/usePendingVerse'
import { useSessionState } from '../hooks/useSessionState'
import { useSongs } from '../hooks/useSongs'
import { useStableCallback } from '../hooks/useStableCallback'
import { useDialogs } from '../components/dialogs/DialogsProvider'
import { useServiceEditor } from '../hooks/useServiceEditor'
import { ServiceEditor } from '../components/service/ServiceEditor'
import { ServiceItemPanel } from '../components/service/ServiceItemPanel'
import { ServiceList, type ServiceSource } from '../components/service/ServiceList'
import { useStageActions } from '../hooks/useStages'
import { useIntegratedTitleBar, useVerseCastDesktop } from '../hooks/useVerseCastDesktop'
import {
  addAllToQueue,
  fetchAgenda,
  fetchMedia,
  reportToService,
  updateTimer,
  saveAgenda,
  updateAgenda,
  addToQueue,
  clearHistory,
  clearQueue,
  displayNextInQueue,
  displayReference,
  fetchBooks,
  fetchChapter,
  fetchHistory,
  fetchQueue,
  fetchSong,
  fetchThemes,
  fetchTranslations,
  removeFromQueue,
  reorderQueue,
  resetDisplay,
  searchVerses,
  searchVersesAll,
  removeProposal,
  runCommand,
  sendMediaLayer,
  startAutoplay,
  stopAutoplay,
  toggleBlackMode,
} from '../lib/api'
import {
  liveReferenceLabel,
  mergeVerses,
  paginateVerses,
  parseQuery,
  queueItemToSearchResult,
  referenceCovers,
  songToSlides,
  targetCovers,
  type VerseSelectionOptions,
} from '../lib/verse-utils'

interface Selection {
  /** Ce que montre l'aperçu : un verset, une diapositive, ou un écran du passage. */
  verse: Slide
  /** Versets du passage sélectionné, quand il en compte plusieurs. */
  range?: VerseResult[]
  /** Traductions propres à l'élément (déroulé, historique) ; sinon réglages de l'opérateur. */
  options: VerseSelectionOptions | null
  queueId: string | null
  /** Carte déjà projetée d'où vient ce contenu. */
  playedId?: string
  /** Sorties prévues pour cet élément ; sinon celles choisies par l'opérateur. */
  stageIds?: string[]
  origin: 'chapter' | 'results' | 'song' | 'rundown' | 'history'
  /** Élément du service en préparation que montre l'aperçu. */
  serviceItemId?: string
}

interface Passage {
  order: number
  chapter: number
}

interface Notice {
  message: string
  tone: 'success' | 'error' | 'info'
}

const WORKSPACES: readonly StudioWorkspaceId[] = ['direct', 'preparation', 'sorties']
const SEARCH_DELAY_MS = 220
const OFFLINE_GRACE_MS = 1500
const OVERLAY_SELECTOR = 'dialog[open], [role="dialog"], [role="alertdialog"], [role="menu"], .vc-combobox-menu'

/** Écrans successifs d'une sélection, et rang de celui qui est en aperçu. */
function paginate(item: Selection, perScreen: number): { pages: Slide[]; index: number } {
  if (!item.range) return { pages: [item.verse], index: 0 }
  const pages = paginateVerses(item.range, perScreen).map((page) => ({
    ...page,
    translationCode: item.verse.translationCode,
  }))
  return { pages, index: Math.max(0, pages.findLastIndex((page) => page.verse <= item.verse.verse)) }
}

const fromQueue = (item: QueuedVerse): Selection => ({
  verse: queueItemToSearchResult(item),
  options: {
    translationCode: item.translation,
    dual: item.dual,
    secondaryTranslation: item.secondaryTranslation,
  },
  queueId: item.id,
  stageIds: item.stageIds,
  origin: 'rundown',
})

const fromService = (item: AgendaVerseItem): Selection => ({
  ...fromQueue({ ...item, id: '', addedAt: 0 }),
  queueId: null,
  serviceItemId: item.id,
})

const isTypingTarget = (target: EventTarget | null): target is HTMLElement =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches('input:not([type="checkbox"]), textarea, select'))

export function ControlPage() {
  const [searchParams] = useSearchParams()
  const requested = searchParams.get('espace') as StudioWorkspaceId
  const workspace = WORKSPACES.includes(requested) ? requested : 'direct'

  return (
    <StudioLayoutProvider workspace={workspace}>
      <ControlDeck />
    </StudioLayoutProvider>
  )
}

function ControlDeck() {
  const navigate = useNavigate()
  const { confirm, pickImage } = useDialogs()
  const { openPreferences } = useAppPanels()
  const { workspace, mode: layoutMode } = useStudioLayout()
  const { showView, toggleNavigator, toggleSide } = useStudioLayoutActions()
  const { theme: appTheme, toggleTheme } = useAppTheme()
  const integratedTitleBar = useIntegratedTitleBar()
  const desktop = useVerseCastDesktop()
  const { state, connected, queue, played, service, history, songNext, timer, autoplay, proposals, receivers, setQueue, setHistory, registry, stageStates, refreshStages, previewStageId } =
    useDisplayState('control')
  const { updateStageConfig, addStage, removeStage, setPreview } = useStageActions(refreshStages)
  const deck = useDeckSettings()
  const { translation } = deck
  const { liveOutputEnabled, setLiveOutputEnabled } = useLiveOutputGate(false)
  const directMode = liveOutputEnabled && workspace === 'direct'
  const preparing = workspace === 'preparation'

  const stages = useMemo(() => registry?.stages ?? [], [registry])
  const outputsInUse = useMemo(() => songOutputs(registry ?? { stages: [], liveStageIds: [] }), [registry])
  const limitsKey = JSON.stringify(songLimitsOf(registry ?? { stages: [], liveStageIds: [] }))
  const songLimits = useMemo(() => JSON.parse(limitsKey) as SongLimits, [limitsKey])
  const liveStageIds = useMemo(
    () => stages.filter((stage) => stage.enabled && registry?.liveStageIds.includes(stage.id)).map((stage) => stage.id),
    [stages, registry],
  )
  const previewStage = stages.find((stage) => stage.id === previewStageId)

  const searchInputRef = useRef<HTMLInputElement>(null)
  const jumpRef = useRef<{ start: number; end: number } | null>(null)
  const submitWhenReadyRef = useRef(false)
  const lockRef = useRef(false)
  const noticeTimerRef = useRef<number | undefined>(undefined)

  const [translations, setTranslations] = useState<Translation[]>([])
  const [books, setBooks] = useState<BookTreeItem[]>([])
  const [themePresets, setThemePresets] = useState<ThemePreset[]>([])
  const [apiError, setApiError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [source, setSource] = useState<'chapter' | 'results'>('chapter')
  const [passage, setPassage] = useSessionState<Passage | null>('passage', null)
  const [chapterVerses, setChapterVerses] = useState<VerseResult[]>([])
  /** Chant ouvert dans la grille, à la place du chapitre. */
  const [openSongId, setOpenSongId] = useSessionState<string | null>('open-song', null)
  const [loadedSong, setLoadedSong] = useState<Song | null>(null)
  const [songDual, setSongDual] = useSessionState('song-dual', true)
  const [selection, setSelection] = useSessionState<Selection | null>('selection', null)
  /** Média préparé, envoyé avec le texte en aperçu ou seul ; `layer: null` rend le fond du thème. */
  const [pendingMedia, setPendingMedia] = useSessionState<{ layer: MediaLayer | null } | null>('pending-media', null)
  const [transition, setTransition] = useSessionState<DisplayTransition>('transition', 'fade')
  const [chosenTargets, setChosenTargets] = useSessionState<string[] | null>('targets', null)
  const [columns, setColumns] = useSessionState('columns', 6)
  const [safeArea, setSafeArea] = useSessionState('safe-area', false)
  const [navigatorTab, setNavigatorTab] = useSessionState<NavigatorTab>('navigator-tab', 'library')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [confirming, setConfirming] = useState<'take' | 'next' | 'rundown' | null>(null)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [importTab, setImportTab] = useState<ImportTab | null>(null)
  const [projectionStageId, setProjectionStageId] = useState<string | null>(null)
  const [previewingOutputs, setPreviewingOutputs] = useState(false)
  const [checkingReadiness, setCheckingReadiness] = useState(false)
  const [offline, setOffline] = useState(false)
  /** Augmente à chaque connexion : une coupure garde les données affichées, un retour les recharge. */
  const [connection, setConnection] = useState(0)

  const notify = useCallback((message: string, tone: Notice['tone'] = 'info') => {
    window.clearTimeout(noticeTimerRef.current)
    setNotice({ message, tone })
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 4000)
  }, [])

  const run = useCallback(
    async (action: () => Promise<void>) => {
      if (lockRef.current) return
      lockRef.current = true
      setBusy(true)
      try {
        await action()
      } catch (error) {
        console.error(error)
        notify(error instanceof Error ? error.message : 'Action impossible.', 'error')
      } finally {
        lockRef.current = false
        setBusy(false)
      }
    },
    [notify],
  )

  const handleQueueLoaded = useCallback(
    (next: QueuedVerse[]) => {
      setQueue(next)
      setSelection(next[0] ? fromQueue(next[0]) : null)
    },
    [setQueue, setSelection],
  )
  const agendas = useAgendas({ run, notify, onQueueLoaded: handleQueueLoaded })

  // --- Service en préparation --------------------------------------------------------------

  const { reload: reloadServices } = agendas
  const editor = useServiceEditor(useCallback(() => void reloadServices().catch(console.error), [reloadServices]))
  /** Service affiché en Préparation ; il se rouvre quand on y revient. */
  const [serviceId, setServiceId] = useSessionState<string | null>('open-service', null)
  const serviceItem = preparing ? editor.content?.items.find((item) => item.id === editor.selectedId) : undefined
  const editingItem = serviceItem && (!selection || selection.serviceItemId === serviceItem.id) ? serviceItem : undefined

  const syncService = useStableCallback((id: string) => {
    if (editor.id === id) return
    editor.open(id).catch((error: unknown) => {
      setServiceId(editor.id)
      notify(error instanceof Error ? error.message : 'Ce service ne s’ouvre pas.', 'error')
    })
  })
  useEffect(() => {
    if (preparing && serviceId) syncService(serviceId)
  }, [preparing, serviceId, syncService])

  const previewServiceItem = useStableCallback((item: AgendaVerseItem) => setSelection(item.kind ? null : fromService(item)))
  useEffect(() => {
    if (serviceItem) previewServiceItem(serviceItem)
  }, [serviceItem, previewServiceItem])

  const openService = (id: string) => {
    setServiceId(id)
    if (!preparing) navigate('/?espace=preparation')
    if (layoutMode !== 'wide') showView('grid')
  }
  const closeService = () =>
    void run(async () => {
      await editor.save()
      setServiceId(null)
      await editor.close()
    })
  const createService = (source: ServiceSource, name: string) =>
    void run(async () => {
      if (source.type === 'agenda' && source.id === editor.id) await editor.save()
      const base =
        source.type === 'agenda'
          ? (await fetchAgenda(source.id)).agenda
          : { items: source.type === 'builtin' ? (SERVICE_TEMPLATES.find((item) => item.id === source.id)?.items ?? []) : [] }
      const { description, startsAt } = { description: undefined, startsAt: undefined, ...base }
      const { agenda } = await saveAgenda(suggestUniqueAgendaName(name, agendas.agendas), base.items, description, { startsAt })
      await reloadServices()
      openService(agenda.id)
    })
  const deleteService = async (id: string) => {
    await agendas.remove(id)
    if (id !== serviceId) return
    editor.forget()
    setServiceId(null)
  }
  const toggleTemplate = ({ id, template }: ServiceAgendaSummary) =>
    void run(async () => {
      await updateAgenda(id, { template: !template })
      await reloadServices()
    })

  /** Charge un service dans le déroulé du Direct ; `false` si l'opérateur renonce. */
  const loadService = async (id: string, name: string): Promise<boolean> => {
    const accepted =
      queue.length === 0 ||
      (await confirm({
        title: `Charger « ${name} » ?`,
        message: `Il remplacera le déroulé actuel (${queue.length} élément${queue.length > 1 ? 's' : ''}).`,
        confirmLabel: 'Remplacer',
        danger: true,
      }))
    if (accepted) await agendas.load(id)
    return accepted
  }
  const afterSave = async (action: (id: string) => Promise<void>) => {
    const { id } = editor
    let saved = false
    await run(async () => {
      await editor.save()
      saved = true
    })
    if (id && saved) await action(id)
  }
  const playService = () =>
    void afterSave(async (id) => {
      if (await loadService(id, editor.content!.name)) navigate('/')
    })
  const sendToTimer = async () => {
    const steps = serviceToTimerSteps(editor.content!)
    const { endsAt } = planService(editor.content!)
    const accepted =
      !timer?.steps.length ||
      (await confirm({
        title: 'Remplacer le programme du Minuteur ?',
        message: `Ses ${timer.steps.length} étape${timer.steps.length > 1 ? 's' : ''} laisseront la place à celles de ce service. Rien ne démarre.`,
        confirmLabel: 'Remplacer',
      }))
    if (!accepted) return
    void run(async () => {
      await updateTimer({ steps, ...(endsAt ? { idealEnd: endsAt } : {}) })
      notify(`${steps.length} étape${steps.length > 1 ? 's' : ''} dans le Minuteur.`, 'success')
    })
  }
  const reportLive = async () => {
    const accepted = await confirm({
      title: `Reporter dans « ${service!.name} » ?`,
      message: 'L’ordre, les ajouts et les retraits faits au Direct remplaceront ceux du service.',
      confirmLabel: 'Reporter',
    })
    if (!accepted) return
    void run(async () => {
      const { agenda } = await reportToService()
      if (editor.id === agenda.id) await editor.open(agenda.id)
      await reloadServices()
      notify(`« ${agenda.name} » est à jour.`, 'success')
    })
  }
  const addMedia = async () => {
    const url = await pickImage()
    if (!url) return
    const name = (await fetchMedia().catch(() => ({ media: [] }))).media.find((item) => item.url === url)?.name ?? ''
    const card = { title: name, text: '', media: { url, fit: 'contain' as const } }
    editor.insert([{ reference: cardLabel(card), translation: '', dual: false, card }])
  }

  // Un fichier de service vient d'être ouvert : il s'affiche.
  const [searchParams, setSearchParams] = useSearchParams()
  const openedAgenda = searchParams.get('agenda')
  const showOpenedAgenda = useStableCallback((id: string) => {
    setSearchParams({ espace: 'preparation' }, { replace: true })
    setNavigatorTab('agendas')
    showView('navigator')
    reloadServices().catch(console.error)
    if (editor.id === id) void run(() => editor.open(id))
    else setServiceId(id)
  })
  useEffect(() => {
    if (openedAgenda) showOpenedAgenda(openedAgenda)
  }, [openedAgenda, showOpenedAgenda])
  // La liste indique quand chaque chant a été projeté : un nouveau chant à l'antenne la rafraîchit.
  const lastSongId = history.find((entry) => entry.song)?.song?.id ?? ''
  const songs = useSongs({ run, notify, version: `${connection}:${lastSongId}` })

  // --- Données de référence, rechargées à chaque reconnexion -------------------------------

  useEffect(() => {
    if (connected) {
      setOffline(false)
      setConnection((value) => value + 1)
      return
    }
    const timer = window.setTimeout(() => setOffline(true), OFFLINE_GRACE_MS)
    return () => window.clearTimeout(timer)
  }, [connected])

  useEffect(() => {
    fetchTranslations().then(setTranslations).catch(console.error)
    fetchThemes()
      .then((data) => setThemePresets(data.presets))
      .catch(console.error)
    fetchQueue()
      .then((data) => setQueue(data.queue))
      .catch(console.error)
    fetchHistory()
      .then((data) => setHistory(data.history))
      .catch(console.error)
  }, [connection, setQueue, setHistory])

  useEffect(() => {
    let cancelled = false
    fetchBooks(translation)
      .then((data) => {
        if (cancelled) return
        setBooks(data)
        setApiError(null)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        const detail = error instanceof Error ? error.message : ''
        setApiError(`Impossible de charger la Bible. ${detail}`.trim())
      })
    return () => {
      cancelled = true
    }
  }, [translation, connection])

  // --- Grille : chapitre ouvert ou résultats de recherche ----------------------------------

  const toRangeSelection = useStableCallback((verses: VerseResult[]): Selection | null => {
    const [verse] = paginateVerses(verses, deck.versesPerScreen)
    if (!verse) return null
    return { verse, range: verses.length > 1 ? verses : undefined, options: null, queueId: null, origin: 'chapter' }
  })

  const settleSearch = useStableCallback((found: Selection | null) => {
    setSearching(false)
    if (!submitWhenReadyRef.current) return
    submitWhenReadyRef.current = false
    if (found) void take(found)
  })

  useEffect(() => {
    if (!passage) return
    let cancelled = false
    fetchChapter(translation, passage.order, passage.chapter)
      .then((verses) => {
        if (cancelled) return
        setChapterVerses(verses)
        const jump = jumpRef.current
        jumpRef.current = null
        if (!jump) {
          settleSearch(null)
          return
        }
        const found = toRangeSelection(verses.filter((item) => item.verse >= jump.start && item.verse <= jump.end))
        if (!found) {
          setSearchError('Cette référence n’existe pas dans cette traduction.')
          settleSearch(null)
          return
        }
        setSelection(found)
        settleSearch(found)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setChapterVerses([])
        setSearchError(error instanceof Error ? error.message : 'Impossible de charger ce chapitre.')
        settleSearch(null)
      })
    return () => {
      cancelled = true
    }
  }, [passage, translation, connection, setSelection, settleSearch, toRangeSelection])

  const openSong = loadedSong?.id === openSongId ? loadedSong : null
  const followedLines = previewStage?.contentOverride?.songLines
  const songSlides = useMemo(() => (openSong ? songToSlides(openSong, songLimits, followedLines) : []), [openSong, songLimits, followedLines])

  // Le nombre de lignes d'une sortie vient de changer : l'aperçu garde les mêmes paroles.
  const cutRef = useRef<SongLimits | null>(null)
  const followCut = useStableCallback((before: SongLimits) => {
    const cue = selection?.verse.song
    if (!selection || !cue || cue.id !== openSong?.id) return
    const verse = songSlides[moveSongSlide(openSong, cue.slide, before, songLimits)]
    if (verse) setSelection({ ...selection, verse })
  })
  useEffect(() => {
    if (!registry) return
    const before = cutRef.current
    cutRef.current = songLimits
    if (before && before !== songLimits) followCut(before)
  }, [registry, songLimits, followCut])

  // Un chant mis en aperçu, d'où qu'il vienne, s'ouvre dans la grille.
  useEffect(() => {
    if (selection?.verse.song) setOpenSongId(selection.verse.song.id)
  }, [selection, setOpenSongId])

  useEffect(() => {
    if (!openSongId) return
    let cancelled = false
    fetchSong(openSongId)
      .then(({ song }) => {
        if (!cancelled) setLoadedSong(song)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setOpenSongId(null)
        notify(error instanceof Error ? error.message : 'Impossible d’ouvrir ce chant.', 'error')
      })
    return () => {
      cancelled = true
    }
  }, [openSongId, connection, setOpenSongId, notify])

  const searchAll = deck.searchAllTranslations
  const intent = useMemo(() => parseQuery(query), [query])
  const searchText = intent?.kind === 'text' || (intent?.kind === 'reference' && searchAll) ? query.trim() : null

  useEffect(() => {
    if (!searchText) {
      setResults([])
      setSource('chapter')
      return
    }
    let cancelled = false
    setSearching(true)
    const timer = window.setTimeout(() => {
      const request = searchAll ? searchVersesAll(searchText) : searchVerses(searchText, translation)
      request
        .then((found) => {
          if (cancelled) return
          setResults(found)
          setSource('results')
          setSearchError(found.length === 0 ? 'Aucun verset trouvé.' : null)
          settleSearch(null)
        })
        .catch((error: unknown) => {
          if (cancelled) return
          setResults([])
          setSearchError(error instanceof Error ? error.message : 'Recherche impossible.')
          settleSearch(null)
        })
    }, SEARCH_DELAY_MS)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [searchText, searchAll, translation, settleSearch])

  const handleQueryChange = useStableCallback((value: string) => {
    setQuery(value)
    setSearchError(null)
    submitWhenReadyRef.current = false
    const next = parseQuery(value)
    if (!next || next.kind === 'text' || (next.kind === 'reference' && searchAll)) {
      if (!next) setSearching(false)
      return
    }
    const { bookOrder, chapter, verseStart, verseEnd } = next.target
    jumpRef.current = next.kind === 'reference' ? { start: verseStart, end: verseEnd } : null
    setSearching(true)
    setOpenSongId(null)
    setPassage({ order: bookOrder, chapter })
    if (layoutMode !== 'wide') showView('grid')
  })

  const slides: Slide[] = source === 'results' ? results : openSongId ? songSlides : chapterVerses
  const screensOnStage = new Set(songSlides.map((slide) => slide.screenId)).size
  const passageBook = passage ? getBookByOrder(passage.order) : undefined
  const gridTitle =
    source === 'results'
      ? `Résultats · ${results.length}`
      : openSongId
        ? openSong
          ? `${openSong.title} · ${songSlides.length} diapositive${songSlides.length > 1 ? 's' : ''}${screensOnStage < songSlides.length ? `, ${screensOnStage} écran${screensOnStage > 1 ? 's' : ''} sur ${previewStage?.name}` : ''}`
          : 'Chant'
        : passageBook && passage
        ? `${passageBook.nameFr} ${passage.chapter} · ${chapterVerses.length} versets`
        : 'Grille'

  // --- Aperçu ------------------------------------------------------------------------------

  const resolveContent = useCallback(
    (item: Selection | null): InspectorContent => ({
      translation: item?.options?.translationCode ?? item?.verse.translationCode ?? translation,
      dual: item?.options?.dual ?? (item?.verse.song ? songDual : deck.dualMode),
      secondaryTranslation: item?.options?.secondaryTranslation ?? deck.secondaryTranslation,
    }),
    [translation, deck.dualMode, deck.secondaryTranslation, songDual],
  )
  const content = useMemo(() => resolveContent(selection), [resolveContent, selection])

  /** Sorties visées, ou `null` pour toutes. Une sortie supprimée depuis ne compte plus. */
  const targetsOf = (item: Selection | null): string[] | null => {
    const known = (item?.stageIds ?? chosenTargets)?.filter((id) => stages.some((stage) => stage.id === id))
    return known?.length ? known : null
  }
  const targets = targetsOf(selection)
  const changeTargets = (next: string[] | null) => {
    if (selection?.stageIds) setSelection({ ...selection, stageIds: next ?? stages.map((stage) => stage.id) })
    else setChosenTargets(next)
  }

  const toRequest = (item: Selection) => {
    const { translation: code, dual, secondaryTranslation } = resolveContent(item)
    const { song, card } = item.verse
    const stageIds = targetsOf(item) ?? undefined
    if (card) return { reference: item.verse.reference, translation: '', dual: false, secondaryTranslation: undefined, song: undefined, card, stageIds }
    if (song) return { reference: item.verse.reference, translation: '', dual, secondaryTranslation: undefined, song, card: undefined, stageIds }
    const bilingual = dual && Boolean(secondaryTranslation) && secondaryTranslation !== code
    return {
      reference: item.verse.reference,
      translation: code,
      dual: bilingual,
      secondaryTranslation: bilingual ? secondaryTranslation : undefined,
      song: undefined,
      card: undefined,
      stageIds,
    }
  }

  const screens = selection ? paginate(selection, deck.versesPerScreen) : null
  const screenRequests = selection && screens ? screens.pages.map((verse) => toRequest({ ...selection, verse })) : []
  const range = selection?.range ? mergeVerses(selection.range) : null

  const siblingScreen = (item: Selection, step: number): Selection | null => {
    const { pages, index } = paginate(item, deck.versesPerScreen)
    const verse = pages[index + step]
    return verse ? { ...item, verse } : null
  }

  const handleVersesPerScreenChange = (count: number) => {
    deck.setVersesPerScreen(count)
    if (!selection?.range) return
    const { pages, index } = paginate(selection, count)
    setSelection({ ...selection, verse: pages[index]! })
  }

  // L'aperçu applique la traduction imposée par la sortie suivie, comme le fera le programme.
  const request = selection ? toRequest(selection) : null
  const stageContent = previewStage?.contentOverride
  const songContent = request?.song ? resolveSongContent(request.dual, stageContent) : null
  const hiddenOnStage = songContent === 'hide' || (Boolean(request && !request.song) && stageContent?.verses === 'hide')
  const card = request?.card
  const previewRequest = request && !card
    ? {
        ...resolveStageContentOverride({ mode: 'verse', ...request, song: undefined }, stageContent),
        ...(songContent ? { dual: true } : {}),
        reference: request.reference,
        song: request.song,
        stage: request.song ? previewStage?.id : undefined,
        revision: request.song ? [request.song.id === openSong?.id ? openSong?.updatedAt : '', stageContent?.songLines, limitsKey].join() : undefined,
      }
    : null
  const { pendingPreview: fetchedPreview, loading: previewLoading, error: previewError } = usePendingVerse(previewRequest)
  const pendingPreview = useMemo(() => (card ? { verses: cardVerses(card), layout: 'single' as const } : fetchedPreview), [card, fetchedPreview])

  const previewTransparent = Boolean(state.theme.outputTransparent)
  const mediaMissesStage = Boolean(pendingMedia?.layer && previewStage && !acceptsMedia(previewStage, previewTransparent, targets))
  const previewMedia = pendingMedia ? (pendingMedia.layer ?? undefined) : state.media
  const previewState = useMemo((): DisplayState | null => {
    if (!selection || !pendingPreview) {
      return pendingMedia && !selection ? { mode: 'empty', layout: 'single', verses: [], theme: state.theme, media: previewMedia, backdropLooks: state.backdropLooks } : null
    }
    // Une sortie qui masque ce contenu le montre quand même en aperçu, avec la mention « masqué ».
    const content = songContent
      ? selectSongVerses(pendingPreview.verses, songContent === 'hide' ? 'lyrics' : songContent)
      : pendingPreview
    return { mode: 'verse', transition: 'cut', theme: state.theme, overlay: activeOverlay(previewStage?.screen), media: previewMedia, backdropLooks: state.backdropLooks, stageName: previewStage?.name, serviceName: service?.name, ...content }
  }, [selection, pendingMedia, previewMedia, pendingPreview, songContent, state.theme, state.backdropLooks, previewStage?.screen, previewStage?.name, service?.name])

  const handleContentChange = useStableCallback((patch: Partial<InspectorContent>) => {
    if (selection?.verse.song) {
      const dual = patch.dual ?? content.dual
      setSongDual(dual)
      if (selection.options) setSelection({ ...selection, options: { ...selection.options, dual } })
      return
    }
    const next = { ...content, ...patch }
    if (next.dual && next.secondaryTranslation === next.translation) {
      next.secondaryTranslation =
        translations.find((item) => item.code !== next.translation)?.code ?? next.secondaryTranslation
    }
    if (selection?.options) {
      setSelection({
        ...selection,
        options: {
          translationCode: next.translation,
          dual: next.dual,
          secondaryTranslation: next.secondaryTranslation,
        },
      })
      return
    }
    if (selection) setSelection({ ...selection, verse: { ...selection.verse, translationCode: next.translation } })
    deck.setTranslation(next.translation)
    deck.setDualMode(next.dual)
    deck.setSecondaryTranslation(next.secondaryTranslation)
  })

  // --- Envoi au programme ------------------------------------------------------------------

  const songSlideAfter = async (cue: SongCue) => {
    const song = openSong?.id === cue.id ? openSong : (await fetchSong(cue.id)).song
    return songToSlides(song, songLimits, followedLines)[cue.slide + 1]
  }

  const cueAfter = async (sent: Selection, remaining: QueuedVerse[]) => {
    if (sent.verse.song) {
      const following = await songSlideAfter(sent.verse.song)
      if (following) {
        setSelection({ verse: following, options: sent.options, queueId: null, stageIds: sent.stageIds, origin: 'song' })
        return
      }
    }
    const nextScreen = siblingScreen(sent, 1)
    if (nextScreen) {
      setSelection(nextScreen)
      return
    }
    if (sent.origin === 'chapter') {
      const last = chapterVerses.findLastIndex((verse) => referenceCovers(sent.verse.reference, verse.reference))
      const following = last >= 0 ? chapterVerses[last + 1] : undefined
      if (following) {
        setSelection({ verse: following, options: null, queueId: null, origin: 'chapter' })
        return
      }
    }
    setSelection(remaining[0] ? fromQueue(remaining[0]) : null)
  }

  const sendMedia = async (layer: MediaLayer | null, stageIds: string[] | null) => {
    await sendMediaLayer(layer, { stageIds: stageIds ?? undefined, transition })
    setPendingMedia(null)
  }

  const chooseMedia = (layer: MediaLayer | null) => {
    if (directMode && connected) void run(() => sendMedia(layer, targets))
    else setPendingMedia({ layer })
    setConfirming(null)
  }

  const send = (item: Selection, cue: boolean) =>
    run(async () => {
      const { reference, translation: code, ...options } = toRequest(item)
      await displayReference(reference, code, { ...options, transition })
      let remaining = queue
      if (item.queueId) {
        remaining = (await removeFromQueue(item.queueId, true)).queue
        setQueue(remaining)
      }
      if (cue) await cueAfter(item, remaining)
      else if (item.queueId) setSelection({ ...item, queueId: null })
      // En dernier : un média refusé ne doit pas retenir le texte.
      if (pendingMedia) await sendMedia(pendingMedia.layer, targetsOf(item))
    })

  const take = useStableCallback((item: Selection | null = selection, confirmed = false) => {
    if ((!item && !pendingMedia) || !connected) return
    if (workspace !== 'direct' && !confirmed) {
      setConfirming('take')
      return
    }
    setConfirming(null)
    return item ? send(item, true) : run(() => sendMedia(pendingMedia!.layer, targets))
  })

  /** Diapositive suivante du chant au programme ; à la fin du chant, le déroulé. */
  const next = useStableCallback((confirmed = false) => {
    if (!songNext) return nextInRundown(confirmed)
    if (!connected) return
    if (workspace !== 'direct' && !confirmed) {
      setConfirming('next')
      return
    }
    setConfirming(null)
    return run(async () => {
      const cue = selection?.verse.song
      const sent = !directMode && !selection?.queueId && cue?.id === songNext.song.id && cue.slide === songNext.song.slide ? selection : null
      await runCommand({ type: 'next', transition })
      if (sent) await cueAfter(sent, queue)
    })
  })

  const nextInRundown = useStableCallback((confirmed = false) => {
    if (!connected || queue.length === 0) return
    if (workspace !== 'direct' && !confirmed) {
      setConfirming('rundown')
      return
    }
    setConfirming(null)
    return run(async () => {
      const sent = queue[0]!
      const data = await displayNextInQueue(transition, chosenTargets ?? undefined)
      setQueue(data.queue)
      if (sent.song) await cueAfter(fromQueue(sent), data.queue)
      else if (!selection || selection.origin === 'rundown' || selection.origin === 'song') {
        setSelection(data.queue[0] ? fromQueue(data.queue[0]) : null)
      }
    })
  })

  const choose = (item: Selection) => {
    setSelection(item)
    setConfirming(null)
    // Un passage est lu à la suite : son écran suivant passe aussitôt en aperçu.
    if (directMode && connected) void send(item, siblingScreen(item, 1) !== null)
  }

  const toSlideSelection = (slide: Slide): Selection => ({
    verse: slide,
    options: null,
    queueId: null,
    origin: source === 'results' ? 'results' : slide.song ? 'song' : 'chapter',
  })

  const handleSlideSelect = useStableCallback((slide: Slide, extend: boolean) => {
    if (extend && source === 'chapter' && !slide.song && selection?.origin === 'chapter') {
      const anchor = chapterVerses.findIndex((verse) => verse.verse === (selection.range?.[0] ?? selection.verse).verse)
      const target = chapterVerses.findIndex((verse) => verse.id === slide.id)
      if (anchor >= 0 && target >= 0) {
        const extended = toRangeSelection(chapterVerses.slice(Math.min(anchor, target), Math.max(anchor, target) + 1))
        if (extended) choose(extended)
        return
      }
    }
    choose(toSlideSelection(slide))
  })

  const handleSlideSend = useStableCallback((slide: Slide) => {
    const item = toSlideSelection(slide)
    setSelection(item)
    void send(item, true)
  })

  const toServiceItem = (item: Selection): AgendaVerseItem => {
    const { stageIds: _targets, ...content } = toRequest(item)
    return content
  }
  const addToService = (items: AgendaVerseItem[]) => {
    if (editor.content) editor.insert(items)
    else notify('Ouvrez d’abord un service, ou créez-en un avec « Nouveau ».')
  }
  const toDragData = useStableCallback((slide: Slide) => JSON.stringify(toServiceItem(toSlideSelection(slide))))

  const queueSelection = useStableCallback((item: Selection) => {
    const { pages } = paginate(item, deck.versesPerScreen)
    if (preparing) {
      addToService(pages.map((verse) => toServiceItem({ ...item, verse })))
      return
    }
    if (pages.length > 1) {
      const fresh = pages
        .map((verse) => toRequest({ ...item, verse }))
        .filter(({ reference }) => !isVerseInQueue(reference, queue))
      if (fresh.length === 0) {
        notify('Ce passage est déjà dans le déroulé.')
        return
      }
      void run(async () => {
        setQueue((await addAllToQueue(fresh)).queue)
        notify(`${fresh.length} écran${fresh.length > 1 ? 's ajoutés' : ' ajouté'} au déroulé.`)
      })
      return
    }
    const { reference, translation: code, dual, secondaryTranslation, song, card, stageIds } = toRequest(item)
    const repeated = isVerseInQueue(reference, queue, song)
    if (repeated && !song && !card) {
      void confirm({
        title: `${reference} est déjà dans le déroulé`,
        message: 'Vous pouvez le prévoir une seconde fois, par exemple pour la conclusion.',
        confirmLabel: 'Ajouter encore',
      }).then((accepted) => {
        if (!accepted) return
        void run(async () => setQueue((await addToQueue(reference, code, dual, secondaryTranslation, song, stageIds, true)).queue))
      })
      return
    }
    void run(async () => {
      setQueue((await addToQueue(reference, code, dual, secondaryTranslation, song, stageIds, undefined, card)).queue)
      if (repeated && song) notify('Ce chant est maintenant plusieurs fois dans le déroulé.')
    })
  })

  const handleSlideQueue = useStableCallback((slide: Slide) => {
    const inRange = source === 'chapter' && selection?.range && targetCovers(range, slide)
    queueSelection(inRange ? selection : toSlideSelection(slide))
  })

  const toggleBlack = useStableCallback(() => {
    // Hors du verrou `run` : l'écran noir doit répondre même pendant un envoi.
    toggleBlackMode().catch((error: unknown) => {
      notify(error instanceof Error ? error.message : 'Écran noir impossible.', 'error')
    })
  })

  const clearProgram = useStableCallback(() => void run(async () => void (await resetDisplay(targets ?? undefined))))

  const handleSubmit = useStableCallback(() => {
    if (searching) {
      submitWhenReadyRef.current = intent?.kind === 'reference' && !searchAll
      return
    }
    if (searchError) return
    if (searchText) {
      if (selection?.origin === 'results' && results.some((item) => item.id === selection.verse.id)) {
        void take()
        searchInputRef.current?.select()
      }
      else if (results[0]) setSelection(toSlideSelection(results[0]))
      return
    }
    if (intent?.kind === 'chapter' && passage) {
      const inChapter = chapterVerses.some((verse) => referenceCovers(selection?.verse.reference ?? null, verse.reference))
      if (!inChapter && chapterVerses[0]) {
        setSelection({ verse: chapterVerses[0], options: null, queueId: null, origin: 'chapter' })
        return
      }
    }
    void take()
    searchInputRef.current?.select()
  })

  const handleHistorySelect = (entry: HistoryEntry) => {
    choose({
      verse: { ...queueItemToSearchResult({ ...entry, dual: Boolean(entry.dual), addedAt: entry.displayedAt }), text: entry.text },
      options: {
        translationCode: entry.translation,
        dual: Boolean(entry.dual),
        secondaryTranslation: entry.secondaryTranslation,
      },
      queueId: null,
      origin: 'history',
    })
  }

  // --- Chants ------------------------------------------------------------------------------

  const loadSong = async (id: string) => {
    let loaded: Song | null = null
    await run(async () => {
      loaded = (await fetchSong(id)).song
    })
    return loaded as Song | null
  }

  const cueSong = (song: Song, slide = 0) => {
    setLoadedSong(song)
    const slides = songToSlides(song, songLimits, followedLines)
    const verse = slides[slide] ?? slides[0]
    if (verse) setSelection({ verse, options: null, queueId: null, origin: 'song' })
  }

  /** Ouvre le chant et prépare sa première diapositive, sans rien envoyer même en mode direct. */
  const handleOpenSong = (id: string) =>
    void loadSong(id).then((song) => {
      if (!song) return
      handleQueryChange('')
      cueSong(song)
      setOpenSongId(id)
      if (layoutMode !== 'wide') showView('grid')
    })

  const handleQueueSong = (id: string) => {
    const cue = { id, slide: 0 }
    if (preparing) {
      addToService([{ reference: songs.songs?.find((song) => song.id === id)?.title ?? 'Chant', translation: '', dual: songDual, song: cue }])
      return
    }
    const repeated = isVerseInQueue('', queue, cue)
    void run(async () => {
      setQueue((await addToQueue('', '', songDual, undefined, cue, chosenTargets ?? undefined)).queue)
      if (repeated) notify('Ce chant est maintenant plusieurs fois dans le déroulé.')
    })
  }

  const startSong = (settings: AutoplaySettings) => {
    if (!openSong) return
    const cue = selection?.verse.song
    void run(async () => {
      await startAutoplay({ ...settings, songId: openSong.id, slide: !settings.restart && cue?.id === openSong.id ? cue.slide : 0, dual: songDual, stageIds: chosenTargets ?? undefined })
    })
  }

  // Le chant avance parfois sans la régie (défilement, MIDI, OSC, téléphone) : l'aperçu suit,
  // sauf si l'opérateur a déjà préparé une autre diapositive.
  const liveSong = state.mode === 'verse' ? state.verses[0]?.song : undefined
  const liveCue = liveSong ? `${liveSong.id}:${liveSong.slide}` : ''
  const previousLiveRef = useRef<SongCue | undefined>(undefined)
  const followLive = useStableCallback((previous: SongCue | undefined) => {
    const cue = selection?.verse.song
    if (!liveSong || !cue || !selection || selection.queueId || cue.id !== liveSong.id || openSong?.id !== cue.id) return
    if (previous?.id !== cue.id || (cue.slide !== previous.slide && cue.slide !== previous.slide + 1)) return
    const verse = songSlides[directMode ? liveSong.slide : liveSong.slide + 1]
    if (verse && verse.song?.slide !== cue.slide) setSelection({ ...selection, verse })
  })
  useEffect(() => {
    followLive(previousLiveRef.current)
    const [id, slide] = liveCue.split(':')
    previousLiveRef.current = id ? { id, slide: Number(slide) } : undefined
  }, [liveCue, followLive])

  const handleSaveSong = async (id: string | null, input: SongInput, songbookIds?: string[]) => {
    const song = await songs.save(id, input, songbookIds)
    const cue = selection?.verse.song
    if (!id || cue?.id === id) cueSong(song, cue?.id === id ? cue.slide : 0)
    else if (openSongId === id) setLoadedSong(song)
  }

  const handleBiblesChanged = useCallback(async () => {
    const list = await fetchTranslations()
    setTranslations(list)
    if (list.length > 0 && !list.some((item) => item.code === translation)) deck.setTranslation(list[0]!.code)
  }, [translation, deck.setTranslation])

  const handleDeleteSong = async (id: string) => {
    await songs.remove(id)
    if (openSongId === id) setOpenSongId(null)
    if (selection?.verse.song?.id === id) setSelection(null)
  }

  const handleRemoveFromQueue = (id: string) =>
    void run(async () => {
      setQueue((await removeFromQueue(id)).queue)
      if (selection?.queueId === id) setSelection({ ...selection, queueId: null })
    })

  // --- Sorties -----------------------------------------------------------------------------

  const handleUpdateStage = useStableCallback((stageId: string, patch: Parameters<typeof updateStageConfig>[1]) => {
    void run(() => updateStageConfig(stageId, patch))
  })
  const handleToggleLive = (stageId: string, enabled: boolean) => handleUpdateStage(stageId, { enabled })
  const handleSelectStage = (stageId: string) => void run(() => setPreview(stageId))
  const openDesign = (stageId: string) => navigate(`/designer?stage=${encodeURIComponent(stageId)}`)

  // --- Clavier et commandes ----------------------------------------------------------------

  const gridColumns = layoutMode === 'compact' ? 2 : layoutMode === 'split' ? Math.min(columns, 3) : columns

  const moveInGrid = (key: string) => {
    const screenStep = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0
    const sibling = selection && screenStep ? siblingScreen(selection, screenStep) : null
    if (sibling) {
      setSelection(sibling)
      return
    }
    if (slides.length === 0) return
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -gridColumns, ArrowDown: gridColumns }[key]!
    const covers = (slide: Slide) => targetCovers(selection?.verse, slide)
    const current = step > 0 ? slides.findLastIndex(covers) : slides.findIndex(covers)
    const target = current < 0 ? 0 : current + step
    const slide = slides[target]
    if (slide) setSelection(toSlideSelection(slide))
  }

  /** Prépare le prochain refrain, couplet… du chant ouvert, ou l'envoie en mode direct. */
  const jumpToSection = (section: SongSectionId) => {
    const cue = selection?.verse.song
    const from = cue && cue.id === openSong?.id ? cue.slide : -1
    const slide = songSlides[findSectionSlide(songSlides.map((item) => item.label ?? ''), section, from)]
    if (slide) choose(toSlideSelection(slide))
    else notify(`Ce chant n’a pas de partie « ${SONG_SECTIONS.find((item) => item.id === section)!.label} ».`)
  }

  /** Télécommande de présentation : elle envoie l'aperçu, qui prépare ensuite la suite. */
  const stepWithClicker = (direction: 'next' | 'previous') => {
    if (direction === 'next' && !directMode) return selection || pendingMedia ? take() : next()
    runCommand({ type: direction }).catch((error: unknown) => notify(error instanceof Error ? error.message : 'Action impossible.'))
  }

  const openDocs = () => {
    if (desktop?.openDocs) {
      void desktop.openDocs()
      return
    }
    window.open('/docs/', '_blank', 'noopener,noreferrer')
  }

  const onboarding = useOnboarding({
    ready: connected && workspace === 'direct',
    onAir: directMode || state.mode !== 'empty' || Boolean(state.media),
    isDesktop: Boolean(desktop),
  })
  const { stop: tourStop, startTour, resumeAt } = useOnboardingTour()

  const handleKeyDown = useStableCallback((event: KeyboardEvent) => {
    if (event.defaultPrevented) return
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key

    if (event.ctrlKey || event.metaKey) {
      if (event.altKey || event.shiftKey) return
      const action = {
        k: () => searchInputRef.current?.focus(),
        b: toggleNavigator,
        i: toggleSide,
        ',': () => openPreferences('general'),
        // Dans un champ, Ctrl+Z annule la frappe ; ailleurs, le dernier changement du service.
        ...(preparing && editor.content && !isTypingTarget(event.target) ? { z: editor.undo, y: editor.redo } : {}),
      }[key]
      if (!action) return
      event.preventDefault()
      action()
      return
    }
    if (event.altKey || isTypingTarget(event.target) || document.querySelector(OVERLAY_SELECTOR)) return

    const control = event.target instanceof Element ? event.target.closest<HTMLElement>('button, a, summary') : null
    if (key === 'Enter' || key === ' ') {
      // Un bouton garde son comportement natif, sauf une diapositive déjà en aperçu : Entrée l'envoie.
      if (control && !(control.dataset.hot !== undefined && (key === ' ' || control.dataset.current))) return
    }

    const section = event.shiftKey && openSong ? SONG_SECTIONS.find((item) => item.key === key) : undefined
    if (section && workspace !== 'sorties') {
      event.preventDefault()
      if (!event.repeat) jumpToSection(section.id)
      return
    }

    const actions: Record<string, () => void> = {
      ...(workspace === 'direct' ? { PageDown: () => void stepWithClicker('next'), PageUp: () => void stepWithClicker('previous') } : {}),
      '.': toggleBlack,
      Enter: () => void take(),
      ' ': () => void next(),
      n: () => void next(),
      q: () => selection && queueSelection(selection),
      b: toggleBlack,
      Escape: () => (confirming ? setConfirming(null) : toggleBlack()),
      c: () => setTransition('cut'),
      f: () => setTransition('fade'),
      F1: openDocs,
      '?': () => setShowShortcuts(true),
    }
    if (/^[0-9]$/.test(key) && workspace === 'direct' && !event.altKey) {
      const stage = targetableStages(stages)[Number(key) - 1]
      if (key !== '0' && !stage) return
      event.preventDefault()
      changeTargets(!stage ? null : targets === null ? [stage.id] : toggleTarget(stages, targets, stage.id))
      return
    }
    const isArrow = key.startsWith('Arrow') && !control?.closest('[role="tablist"]')
    const action = isArrow ? () => moveInGrid(key) : actions[key]
    if (!action || workspace === 'sorties' && !['b', 'Escape', '?', 'F1'].includes(key)) return
    event.preventDefault()
    if (event.repeat && !isArrow) return
    action()
  })

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  // Après un clic souris, le focus quitte le bouton : Entrée et Espace restent des commandes d'antenne.
  function releaseFocus(event: MouseEvent) {
    if (event.detail === 0 || !(event.target instanceof Element)) return
    const button = event.target.closest<HTMLElement>('button')
    if (button && !button.matches('[aria-haspopup], [role="combobox"]')) button.blur()
  }

  const commands: OmniboxCommand[] = [
    { id: 'black', label: 'Écran noir', shortcut: 'B', run: toggleBlack },
    { id: 'clear', label: 'Vider le programme', run: clearProgram },
    { id: 'media', label: 'Choisir un média', run: () => {
      setNavigatorTab('media')
      showView('navigator')
    } },
    { id: 'next', label: 'Suivant', shortcut: 'N', run: () => void next() },
    { id: 'rundown', label: 'Suivant du déroulé', run: () => void nextInRundown() },
    { id: 'studio', label: 'Mode studio', run: () => setLiveOutputEnabled(false) },
    { id: 'live', label: 'Mode direct', run: () => setLiveOutputEnabled(true) },
    { id: 'space-direct', label: 'Espace Direct', shortcut: 'Ctrl+1', run: () => navigate('/') },
    { id: 'space-prep', label: 'Espace Préparation', shortcut: 'Ctrl+2', run: () => navigate('/?espace=preparation') },
    { id: 'space-out', label: 'Espace Sorties', shortcut: 'Ctrl+3', run: () => navigate('/?espace=sorties') },
    { id: 'space-timer', label: 'Espace Minuteur', shortcut: 'Ctrl+5', run: () => navigate('/minuteur') },
    { id: 'space-design', label: 'Espace Design', shortcut: 'Ctrl+4', run: () => navigate('/designer') },
    ...stages.map((stage) => {
      const live = liveStageIds.includes(stage.id)
      return {
        id: `stage-${stage.id}`,
        label: `${live ? 'Désactiver' : 'Activer'} la sortie ${stage.name}`,
        run: () => handleToggleLive(stage.id, !live),
      }
    }),
    { id: 'song-prepare', label: 'Préparer des chants à importer', run: () => setImportTab('prepare') },
    { id: 'readiness', label: 'Vérification avant le culte', run: () => setCheckingReadiness(true) },
    { id: 'control', label: 'Clicker, MIDI et OSC', run: () => openPreferences('control') },
    { id: 'previews', label: 'Aperçu des sorties', run: () => setPreviewingOutputs(true) },
    ...(desktop ? [{ id: 'project', label: 'Projeter sur un écran', run: () => setProjectionStageId(previewStageId) }] : []),
    { id: 'theme', label: appTheme === 'dark' ? 'Interface claire' : 'Interface sombre', run: toggleTheme },
    { id: 'prefs', label: 'Préférences', shortcut: 'Ctrl+,', run: () => openPreferences('general') },
    { id: 'backup', label: 'Sauvegarde et restauration', run: () => openPreferences('backup') },
    { id: 'docs', label: 'Documentation', shortcut: 'F1', run: openDocs },
    { id: 'tour', label: resumeAt ? `Reprendre la visite guidée (${resumeAt})` : 'Revoir la visite guidée', run: () => startTour() },
    { id: 'news', label: 'Voir les nouveautés', run: onboarding.openNews },
    { id: 'help', label: 'Raccourcis clavier', shortcut: '?', run: () => setShowShortcuts(true) },
  ]

  // --- Rendu -------------------------------------------------------------------------------

  const programReference = liveReferenceLabel(state)
  const programVerse = state.mode === 'verse' ? state.verses[0] : undefined
  const programTarget = programVerse ? { reference: programVerse.reference, song: programVerse.song } : null
  const programTheme = normalizeThemeConfig(state.theme)
  const stageLive = liveStageIds.includes(previewStageId)
  const fadeLabel =
    transition === 'cut'
      ? 'Coupe'
      : `${programTheme.transitionType === 'slide' ? 'Glissé' : 'Fondu'} ${programTheme.transitionMs} ms`
  const previewReference = selection?.verse.reference ?? null
  const canTake = Boolean(selection || pendingMedia) && connected && !busy && !previewError

  const previewMonitor = (
    <Monitor
      kind="preview"
      state={previewState}
      empty="Tapez une référence ou cliquez une diapositive"
      error={previewError}
      reference={previewReference}
      detail={[
        [previewRequest?.translation, previewRequest?.dual ? previewRequest.secondaryTranslation : null]
          .filter(Boolean)
          .join(' + '),
        hiddenOnStage ? `Masqué sur ${previewStage?.name}` : '',
        mediaMissesStage ? `Média absent de ${previewStage?.name}` : pendingMedia ? (pendingMedia.layer ? 'Média prêt' : 'Fond du thème') : '',
        fadeLabel,
      ]
        .filter(Boolean)
        .join(' · ')}
      safeArea={safeArea}
      actions={
        <div className="rg-monitor-actions">
          <Tooltip label="Zone de sécurité 90 %">
            <button
              type="button"
              className="rg-btn rg-btn-icon rg-btn-quiet"
              aria-label="Afficher la zone de sécurité"
              aria-pressed={safeArea}
              onClick={() => setSafeArea(!safeArea)}
            >
              <Frame className="rg-icon-sm" />
            </button>
          </Tooltip>
          <Combobox
            value={previewStageId}
            options={stages.map((stage) => ({ value: stage.id, label: stage.name }))}
            ariaLabel="Sortie suivie par les moniteurs"
            onChange={handleSelectStage}
          />
        </div>
      }
    />
  )

  const slideGrid = (
    <SlideGrid
      slides={slides}
      title={gridTitle}
      source={source}
      resultCount={results.length}
      hasChapter={openSongId ? songSlides.length > 0 : chapterVerses.length > 0}
      isSong={openSongId !== null}
      emptyState={
        source === 'results' ? (
          <p>Aucun verset ne contient « {query.trim()} » en {searchAll ? 'aucune traduction' : translation}.</p>
        ) : openSongId ? (
          <p>Chargement du chant…</p>
        ) : (
          <>
            <p>Ouvrez un chapitre ou un chant dans le navigateur, ou tapez « Jean 3 ».</p>
            <button type="button" className="rg-btn" onClick={() => searchInputRef.current?.focus()}>
              Rechercher
              <kbd>Ctrl+K</kbd>
            </button>
          </>
        )
      }
      theme={state.theme}
      columns={gridColumns}
      preview={selection?.verse ?? null}
      previewTranslation={content.translation}
      range={range}
      versesPerScreen={deck.versesPerScreen}
      onVersesPerScreenChange={handleVersesPerScreenChange}
      program={programTarget}
      programTranslation={state.verses[0]?.translationCode ?? null}
      queue={queue}
      canSend={workspace === 'direct' && connected}
      sendOnDoubleClick={workspace === 'direct' && connected && !directMode}
      onSourceChange={setSource}
      onColumnsChange={setColumns}
      onSelect={handleSlideSelect}
      onQueue={handleSlideQueue}
      onSend={handleSlideSend}
      toDragData={preparing ? toDragData : undefined}
      addLabel={preparing ? 'Ajouter au service' : undefined}
      tools={
        workspace === 'direct' && (autoplay || (source === 'chapter' && openSong)) ? (
          <AutoplayControl autoplay={autoplay} timed={Boolean(openSong?.timings?.length)} disabled={busy || !connected} onStart={startSong} onStop={() => void run(async () => void (await stopAutoplay()))} />
        ) : preparing ? (
          <button
            type="button"
            className="rg-btn rg-btn-icon rg-btn-quiet"
            data-tip="Fermer la grille"
            aria-label="Fermer la grille"
            onClick={() => {
              handleQueryChange('')
              setOpenSongId(null)
              setPassage(null)
            }}
          >
            <X className="rg-icon-sm" />
          </button>
        ) : null
      }
    />
  )

  const center = !preparing ? slideGrid : (
    <div className="rg-prep-center">
      {editor.content ? (
        <ServiceEditor
          editor={editor}
          stages={stages}
          busy={busy || !connected}
          onSelect={previewServiceItem}
          onAddMedia={() => void addMedia()}
          onSaveFile={() => void afterSave(agendas.saveFile)}
          onPlay={playService}
          onSendToTimer={() => void sendToTimer()}
          onClose={closeService}
        />
      ) : (
        <div className="rg-panel rg-prep-start">
          <h2>Préparez votre service</h2>
          <p>Partez d’un modèle, ou ouvrez un service depuis l’onglet Services.</p>
          <div>
            {SERVICE_TEMPLATES.map(({ id, name }) => (
              <button key={id} type="button" className="rg-btn" disabled={busy || !connected} onClick={() => createService({ type: 'builtin', id }, name)}>
                {name}
              </button>
            ))}
            <button type="button" className="rg-btn" disabled={busy || !connected} onClick={() => createService({ type: 'blank' }, 'Nouveau service')}>
              Service vide
            </button>
          </div>
        </div>
      )}
      {slides.length > 0 || openSongId ? slideGrid : null}
    </div>
  )

  const monitors = preparing ? (
    <div className="rg-monitors rg-monitors-single">{previewMonitor}</div>
  ) : (
    <div className="rg-monitors">
      {previewMonitor}
      <TakeBlock
        transition={transition}
        busy={busy}
        canTake={canTake}
        canNext={connected && !busy && (songNext !== null || queue.length > 0)}
        nextReference={songNext?.reference ?? queue[0]?.reference ?? null}
        onTransitionChange={setTransition}
        onTake={() => void take()}
        onNext={() => void next()}
      />
      <TargetBar stages={stages} stageStates={stageStates} liveStageIds={liveStageIds} targets={targets} onChange={changeTargets} />
      <Monitor
        kind="program"
        state={state}
        empty={stageLive ? 'Rien au programme' : 'Sortie désactivée'}
        reference={programReference}
        detail={previewStage?.name ?? ''}
        safeArea={safeArea}
        actions={
          <div className="rg-monitor-actions">
            {state.media ? (
              <Tooltip label="Retirer le média">
                <button
                  type="button"
                  className="rg-btn rg-btn-icon rg-btn-quiet"
                  aria-label="Retirer le média"
                  disabled={busy || !connected}
                  onClick={() => void run(async () => void (await sendMediaLayer(null, { stageIds: targets ?? undefined, transition })))}
                >
                  <ImageOff className="rg-icon-sm" />
                </button>
              </Tooltip>
            ) : null}
            <Tooltip label="Vider le programme">
              <button
                type="button"
                className="rg-btn rg-btn-icon rg-btn-quiet"
                aria-label="Vider le programme"
                disabled={busy || state.mode === 'empty'}
                onClick={clearProgram}
              >
                <Eraser className="rg-icon-sm" />
              </button>
            </Tooltip>
          </div>
        }
      />
    </div>
  )

  const omnibox = (
    <Omnibox
      value={query}
      error={searchError}
      loading={searching}
      inputRef={searchInputRef}
      commands={commands}
      agendas={agendas.agendas.filter((service) => !service.template)}
      onChange={handleQueryChange}
      onSubmit={handleSubmit}
      onQueue={() => selection && queueSelection(selection)}
      onLoadAgenda={(id) => (preparing ? openService(id) : void loadService(id, agendas.agendas.find((service) => service.id === id)?.name ?? 'ce service'))}
      onOpenSong={handleOpenSong}
    />
  )

  const tools = (
    <div className="rg-tools">
      <StudioLayoutToggles />
      {desktop ? (
        <Tooltip label="Projeter sur un écran">
          <button
            type="button"
            className="rg-btn rg-btn-icon rg-btn-quiet"
            data-tour="project"
            aria-label="Projeter sur un écran"
            onClick={() => setProjectionStageId(previewStageId)}
          >
            <MonitorUp className="rg-icon" />
          </button>
        </Tooltip>
      ) : null}
      <Tooltip label="Vérification avant le culte">
        <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" data-tour="readiness" aria-label="Vérification avant le culte" onClick={() => setCheckingReadiness(true)}>
          <ShieldCheck className="rg-icon" />
        </button>
      </Tooltip>
      <Tooltip label="Aperçu des sorties">
        <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" data-tour="previews" aria-label="Aperçu des sorties" onClick={() => setPreviewingOutputs(true)}>
          <LayoutGrid className="rg-icon" />
        </button>
      </Tooltip>
      <BroadcastLinksPanel onOpenPreferences={openPreferences} />
      <Tooltip label="Documentation (F1)">
        <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" data-tour="docs" aria-label="Documentation" onClick={openDocs}>
          <BookOpen className="rg-icon" />
        </button>
      </Tooltip>
      <ThemeSwitcher />
      <UpdateButton />
      <Tooltip label="Préférences (Ctrl+,)">
        <button
          type="button"
          className="rg-btn rg-btn-icon rg-btn-quiet"
          data-tour="preferences"
          aria-label="Préférences"
          onClick={() => openPreferences('general')}
        >
          <Settings2 className="rg-icon" />
        </button>
      </Tooltip>
    </div>
  )

  return (
    <div
      className={`rg-app${integratedTitleBar ? ' rg-app-with-titlebar' : ''}`}
      data-direct={directMode || undefined}
      onClick={releaseFocus}
    >
      <DesktopTitleBar search={omnibox} actions={tools} />
      <TransportBar space={workspace} black={state.mode === 'black' || Boolean(state.publicBlack)} onToggleBlack={toggleBlack}>
        {integratedTitleBar ? null : omnibox}
        <div className="rg-segment rg-mode" role="group" aria-label="Mode d'envoi">
          <button
            type="button"
            aria-pressed={!liveOutputEnabled}
            data-tip="Mode studio : un clic prépare l'aperçu, rien n'est diffusé"
            onClick={() => setLiveOutputEnabled(false)}
          >
            <Eye className="rg-icon-sm" aria-hidden="true" />
            <span>Studio</span>
          </button>
          <button
            type="button"
            className="rg-mode-direct"
            aria-pressed={liveOutputEnabled}
            data-tip="Mode direct : chaque clic est diffusé"
            onClick={() => setLiveOutputEnabled(true)}
          >
            <Radio className="rg-icon-sm" aria-hidden="true" />
            <span>Direct</span>
          </button>
        </div>
        <ServiceClock />
        <ServiceTimer timer={timer} stages={stages} disabled={!connected} notify={notify} />
        {integratedTitleBar ? null : tools}
      </TransportBar>

      {offline ? (
        <p className="rg-banner rg-banner-error" role="alert">
          <WifiOff className="rg-icon" aria-hidden="true" />
          Connexion au serveur perdue. L&apos;antenne garde la dernière image.
        </p>
      ) : apiError ? (
        <p className="rg-banner rg-banner-error" role="alert">
          <TriangleAlert className="rg-icon" aria-hidden="true" />
          {apiError}
        </p>
      ) : null}
      {confirming ? (
        <div className="rg-banner rg-banner-cue" role="alert">
          <TriangleAlert className="rg-icon" aria-hidden="true" />
          <span>
            Vous n&apos;êtes pas en Direct. Envoyer{' '}
            <strong className="rg-ref">{confirming === 'take' ? (previewReference ?? 'le média') : ((confirming === 'next' && songNext?.reference) || queue[0]?.reference)}</strong> au
            programme ?
          </span>
          <button
            type="button"
            className="rg-btn"
            onClick={() => void (confirming === 'take' ? take(undefined, true) : confirming === 'next' ? next(true) : nextInRundown(true))}
          >
            Envoyer quand même
          </button>
          <button type="button" className="rg-btn rg-btn-quiet" onClick={() => setConfirming(null)}>
            Annuler
          </button>
        </div>
      ) : null}

      {workspace === 'sorties' ? (
        <OutputsMatrix
          stages={stages}
          stageStates={stageStates}
          receivers={receivers}
          liveStageIds={liveStageIds}
          themePresets={themePresets}
          translations={translations}
          onToggleLive={handleToggleLive}
          onUpdateStage={handleUpdateStage}
          onCreateStage={(name, role) => void run(() => addStage(name, previewStage?.role ? undefined : previewStageId, role))}
          onDeleteStage={(stageId) => void run(() => removeStage(stageId))}
          onCustomizeStage={openDesign}
          onOpenProjection={setProjectionStageId}
          onOpenPreviews={() => setPreviewingOutputs(true)}
          notify={notify}
        />
      ) : (
        <StudioWorkspace
          queueCount={queue.length}
          onAir={state.mode === 'verse'}
          monitors={monitors}
          grid={center}
          navigator={
            <Navigator
              tab={tourStop?.tab ?? navigatorTab}
              onTabChange={setNavigatorTab}
              books={books}
              openBook={passage?.order ?? null}
              openChapter={passage?.chapter ?? null}
              onOpenChapter={(book, chapter) => {
                handleQueryChange('')
                setOpenSongId(null)
                setPassage({ order: book.order, chapter })
                if (layoutMode !== 'wide') showView('grid')
              }}
              onImportBibles={() => setImportTab('bibles')}
              history={
                <HistoryList
                  history={history}
                  onSelect={handleHistorySelect}
                  onClear={() => void run(async () => setHistory((await clearHistory()).history))}
                />
              }
              songs={
                <SongsPanel
                  songs={songs.songs}
                  query={songs.query}
                  openSongId={openSongId}
                  busy={busy || !connected}
                  theme={state.theme}
                  outputs={outputsInUse}
                  followedId={previewStageId}
                  recueils={{
                    items: songs.songbooks,
                    unfiled: songs.unfiled,
                    activeId: songs.activeSongbookId,
                    setActive: songs.setActiveSongbookId,
                    create: songs.createSongbook,
                    update: songs.updateSongbook,
                    remove: songs.deleteSongbook,
                    addSongs: songs.addSongsToSongbook,
                    removeSong: songs.removeSongFromSongbook,
                  }}
                  onQueryChange={songs.setQuery}
                  onOpen={handleOpenSong}
                  onQueue={handleQueueSong}
                  toService={preparing}
                  onLoadSong={loadSong}
                  onSave={handleSaveSong}
                  onDelete={handleDeleteSong}
                  onOpenImport={() => setImportTab('songbooks')}
                  onImportEasyWorship={songs.importInstalledEasyWorship}
                  proposals={proposals}
                  onRefuseProposal={(id) => run(async () => void (await removeProposal(id)))}
                />
              }
              media={<MediaPanel pending={pendingMedia ? pendingMedia.layer : undefined} live={state.media ?? null} disabled={busy || !connected} onChoose={chooseMedia} />}
              agendas={
                <ServiceList
                  services={agendas.agendas}
                  openId={preparing ? serviceId : null}
                  busy={busy || !connected}
                  onOpen={openService}
                  onLoad={preparing ? undefined : (service) => void loadService(service.id, service.name)}
                  onCreate={createService}
                  onToggleTemplate={toggleTemplate}
                  onDelete={(id) => void deleteService(id)}
                />
              }
            />
          }
          side={
            <div className="rg-side">
              {editingItem ? (
                <ServiceItemPanel
                  key={editingItem.id}
                  item={editingItem}
                  problem={editor.problems[editingItem.id!]}
                  stages={stages}
                  translations={translations}
                  onChange={(patch) => editor.updateItem(editingItem.id!, patch)}
                  onPickMedia={pickImage}
                  onDuplicate={() => editor.duplicateItem(editingItem.id!)}
                  onRemove={() => editor.removeItem(editingItem.id!)}
                />
              ) : (
              <Inspector
                reference={previewReference}
                isSong={Boolean(selection?.verse.song)}
                isCard={Boolean(selection?.verse.card)}
                destination={preparing ? 'service' : 'déroulé'}
                verses={previewState?.verses ?? []}
                loading={previewLoading}
                error={previewError}
                content={content}
                inQueue={
                  !preparing &&
                  screenRequests.length > 0 &&
                  screenRequests.every(({ reference, song }) => isVerseInQueue(reference, queue, song))
                }
                passage={
                  range && screens && screens.pages.length > 1
                    ? { reference: range.reference, page: screens.index + 1, pages: screens.pages.length }
                    : null
                }
                busy={busy}
                translations={translations}
                stage={previewStage}
                themePresets={themePresets}
                onContentChange={handleContentChange}
                onQueue={() => selection && queueSelection(selection)}
                onClear={() => setSelection(null)}
                onUpdateStage={handleUpdateStage}
                onCustomizeStage={openDesign}
              />
              )}
              {preparing ? null : (
                <Multiview
                  stages={stages}
                  stageStates={stageStates}
                  liveStageIds={liveStageIds}
                  previewStageId={previewStageId}
                  onSelectStage={handleSelectStage}
                  onToggleLive={handleToggleLive}
                  onOpenRouting={() => navigate('/?espace=sorties')}
                />
              )}
            </div>
          }
          rundown={
            <RundownStrip
              queue={queue}
              played={played}
              serviceName={service?.name ?? null}
              onReport={() => void reportLive()}
              agendas={agendas.agendas}
              selectedId={selection?.queueId ?? selection?.playedId ?? null}
              stages={stages}
              busy={busy}
              onSelect={(item) => choose(fromQueue(item))}
              onSelectPlayed={(item) => choose({ ...fromQueue(item), queueId: null, playedId: item.id })}
              onRemove={handleRemoveFromQueue}
              onClear={() => void run(async () => setQueue((await clearQueue()).queue))}
              onReorder={(ids) => void run(async () => setQueue((await reorderQueue(ids)).queue))}
              onOpenAgendas={() => {
                setNavigatorTab('agendas')
                showView('navigator')
              }}
              onSaveAgenda={agendas.saveNew}
            />
          }
        />
      )}

      <StudioStatusBar
        connected={connected}
        stages={stages}
        liveStageIds={liveStageIds}
        translation={translation}
        lastSentAt={history[0]?.displayedAt ?? null}
        onShowShortcuts={() => setShowShortcuts(true)}
      />

      {showShortcuts ? <ShortcutsDialog onClose={() => setShowShortcuts(false)} /> : null}
      {importTab ? (
        <ImportDialog
          initialTab={importTab}
          translations={translations}
          busy={busy || !connected}
          onClose={() => setImportTab(null)}
          onImported={async (result) => {
            songs.refresh()
            const firstBook = result.songbooks.find((item) => item.songbookId && !item.error)?.songbookId
            if (firstBook && !songs.activeSongbookId) songs.setActiveSongbookId(firstBook)
            await handleBiblesChanged()
          }}
          onBiblesChanged={handleBiblesChanged}
          onUseBible={(code) => {
            deck.setTranslation(code)
            setImportTab(null)
          }}
          onUseSongbook={(id) => {
            songs.setActiveSongbookId(id)
            setImportTab(null)
          }}
          onImportLocalSongs={songs.importFiles}
        />
      ) : null}
      {checkingReadiness ? (
        <ReadinessDialog
          stages={stages}
          liveStageIds={liveStageIds}
          receivers={receivers}
          connected={connected}
          black={state.mode === 'black' || Boolean(state.publicBlack)}
          queue={queue}
          timer={timer}
          onAir={programReference}
          onOpenOutputs={() => navigate('/?espace=sorties')}
          onOpenNdi={() => openPreferences('ndi')}
          onOpenProjection={setProjectionStageId}
          onToggleBlack={toggleBlack}
          onClose={() => setCheckingReadiness(false)}
        />
      ) : null}
      {previewingOutputs ? (
        <OutputsPreview
          stages={stages}
          stageStates={stageStates}
          receivers={receivers}
          liveStageIds={liveStageIds}
          onUpdateStage={handleUpdateStage}
          onCustomizeStage={openDesign}
          onClose={() => setPreviewingOutputs(false)}
        />
      ) : null}
      {projectionStageId ? (
        <StageProjectionModal
          initialStageId={projectionStageId}
          stages={stages}
          onClose={() => setProjectionStageId(null)}
          onProjected={() => void refreshStages()}
          onOpenPreviews={() => setPreviewingOutputs(true)}
        />
      ) : null}
      {onboarding.news.length > 0 ? (
        <WhatsNew
          items={onboarding.news}
          onAction={(id) => commands.find((command) => command.id === id)?.run()}
          onClose={onboarding.closeNews}
        />
      ) : null}
      {notice ? <Toast message={notice.message} tone={notice.tone} /> : null}
    </div>
  )
}
