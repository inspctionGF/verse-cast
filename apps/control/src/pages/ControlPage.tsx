import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { LayoutGrid, Eraser, Eye, Frame, MonitorUp, Radio, Settings2, TriangleAlert, WifiOff } from 'lucide-react'
import type {
  BookTreeItem,
  DisplayState,
  DisplayTransition,
  HistoryEntry,
  QueuedVerse,
  SearchResult,
  Song,
  SongCue,
  SongInput,
  ThemePreset,
  VerseResult,
} from '@verse-cast/shared'
import {
  activeOverlay,
  getBookByOrder,
  isVerseInQueue,
  normalizeThemeConfig,
  resolveStageContentOverride,
  resolveSongContent,
  selectSongVerses,
} from '@verse-cast/shared'
import { AgendaPanel } from '../components/AgendaPanel'
import { BroadcastLinksPanel } from '../components/BroadcastLinksPanel'
import { Combobox } from '../components/Combobox'
import { DesktopTitleBar } from '../components/DesktopTitleBar'
import type { PreferencesSection } from '../components/preferences/types'
import { Inspector, type InspectorContent } from '../components/regie/Inspector'
import { Monitor } from '../components/regie/Monitor'
import { Multiview } from '../components/regie/Multiview'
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
import { TargetBar, targetableStages, toggleTarget } from '../components/regie/TargetBar'
import { TakeBlock } from '../components/regie/TakeBlock'
import { TransportBar } from '../components/regie/TransportBar'
import { SongsPanel } from '../components/regie/SongsPanel'
import { StageProjectionModal } from '../components/StageProjectionModal'
import { StudioLayoutToggles } from '../components/studio/StudioLayoutToggles'
import { StudioStatusBar } from '../components/studio/StudioStatusBar'
import { StudioWorkspace } from '../components/studio/StudioWorkspace'
import { ThemeSwitcher } from '../components/ThemeSwitcher'
import { Toast } from '../components/Toast'
import { Tooltip } from '../components/Tooltip'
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
import { useStageActions } from '../hooks/useStages'
import { useIntegratedTitleBar, useVerseCastDesktop } from '../hooks/useVerseCastDesktop'
import {
  addAllToQueue,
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
  /** Sorties prévues pour cet élément ; sinon celles choisies par l'opérateur. */
  stageIds?: string[]
  origin: 'chapter' | 'results' | 'song' | 'rundown' | 'history'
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
  const { workspace, mode: layoutMode } = useStudioLayout()
  const { showView, toggleNavigator, toggleSide } = useStudioLayoutActions()
  const { theme: appTheme, toggleTheme } = useAppTheme()
  const integratedTitleBar = useIntegratedTitleBar()
  const desktop = useVerseCastDesktop()
  const { state, connected, queue, history, timer, receivers, setQueue, setHistory, registry, stageStates, refreshStages, previewStageId } =
    useDisplayState('control')
  const { updateStageConfig, addStage, removeStage, setPreview } = useStageActions(refreshStages)
  const deck = useDeckSettings()
  const { translation } = deck
  const { liveOutputEnabled, setLiveOutputEnabled } = useLiveOutputGate(false)
  const directMode = liveOutputEnabled && workspace === 'direct'

  const stages = useMemo(() => registry?.stages ?? [], [registry])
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

  const [translations, setTranslations] = useState<Array<{ code: string; name: string }>>([])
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
  const [transition, setTransition] = useSessionState<DisplayTransition>('transition', 'fade')
  const [chosenTargets, setChosenTargets] = useSessionState<string[] | null>('targets', null)
  const [columns, setColumns] = useSessionState('columns', 6)
  const [safeArea, setSafeArea] = useSessionState('safe-area', false)
  const [navigatorTab, setNavigatorTab] = useSessionState<NavigatorTab>('navigator-tab', 'library')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [confirming, setConfirming] = useState<'take' | 'next' | null>(null)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [projectionStageId, setProjectionStageId] = useState<string | null>(null)
  const [previewingOutputs, setPreviewingOutputs] = useState(false)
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
  const songSlides = useMemo(() => (openSong ? songToSlides(openSong) : []), [openSong])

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
  const passageBook = passage ? getBookByOrder(passage.order) : undefined
  const gridTitle =
    source === 'results'
      ? `Résultats · ${results.length}`
      : openSongId
        ? openSong
          ? `${openSong.title} · ${songSlides.length} diapositive${songSlides.length > 1 ? 's' : ''}`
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
    const { song } = item.verse
    const stageIds = targetsOf(item) ?? undefined
    if (song) return { reference: item.verse.reference, translation: '', dual, secondaryTranslation: undefined, song, stageIds }
    const bilingual = dual && Boolean(secondaryTranslation) && secondaryTranslation !== code
    return {
      reference: item.verse.reference,
      translation: code,
      dual: bilingual,
      secondaryTranslation: bilingual ? secondaryTranslation : undefined,
      song: undefined,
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
  const previewRequest = request
    ? {
        ...resolveStageContentOverride({ mode: 'verse', ...request, song: undefined }, stageContent),
        ...(songContent ? { dual: true } : {}),
        reference: request.reference,
        song: request.song,
        revision: request.song?.id === openSong?.id ? openSong?.updatedAt : undefined,
      }
    : null
  const { pendingPreview, loading: previewLoading, error: previewError } = usePendingVerse(previewRequest)

  const previewState = useMemo((): DisplayState | null => {
    if (!selection || !pendingPreview) return null
    // Une sortie qui masque ce contenu le montre quand même en aperçu, avec la mention « masqué ».
    const content = songContent
      ? selectSongVerses(pendingPreview.verses, songContent === 'hide' ? 'lyrics' : songContent)
      : pendingPreview
    return { mode: 'verse', transition: 'cut', theme: state.theme, overlay: activeOverlay(previewStage?.screen), ...content }
  }, [selection, pendingPreview, songContent, state.theme, previewStage?.screen])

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
    return songToSlides(song)[cue.slide + 1]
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

  const send = (item: Selection, cue: boolean) =>
    run(async () => {
      const { reference, translation: code, ...options } = toRequest(item)
      await displayReference(reference, code, { ...options, transition })
      let remaining = queue
      if (item.queueId) {
        remaining = (await removeFromQueue(item.queueId)).queue
        setQueue(remaining)
      }
      if (cue) await cueAfter(item, remaining)
      else if (item.queueId) setSelection({ ...item, queueId: null })
    })

  const take = useStableCallback((item: Selection | null = selection, confirmed = false) => {
    if (!item || !connected) return
    if (workspace !== 'direct' && !confirmed) {
      setConfirming('take')
      return
    }
    setConfirming(null)
    return send(item, true)
  })

  const next = useStableCallback((confirmed = false) => {
    if (!connected || queue.length === 0) return
    if (workspace !== 'direct' && !confirmed) {
      setConfirming('next')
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

  const queueSelection = useStableCallback((item: Selection) => {
    const { pages } = paginate(item, deck.versesPerScreen)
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
    const { reference, translation: code, dual, secondaryTranslation, song, stageIds } = toRequest(item)
    if (isVerseInQueue(reference, queue, song)) {
      notify(`${reference} est déjà dans le déroulé.`)
      return
    }
    void run(async () => {
      setQueue((await addToQueue(reference, code, dual, secondaryTranslation, song, stageIds)).queue)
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
    const slides = songToSlides(song)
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
    if (isVerseInQueue('', queue, cue)) {
      notify('Ce chant est déjà dans le déroulé.')
      return
    }
    void run(async () => {
      setQueue((await addToQueue('', '', songDual, undefined, cue, chosenTargets ?? undefined)).queue)
    })
  }

  const handleSaveSong = async (id: string | null, input: SongInput) => {
    const song = await songs.save(id, input)
    const cue = selection?.verse.song
    if (!id || cue?.id === id) cueSong(song, cue?.id === id ? cue.slide : 0)
    else if (openSongId === id) setLoadedSong(song)
  }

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
  const openPreferences = (section: PreferencesSection) =>
    navigate(`/preferences?section=${encodeURIComponent(section)}`)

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

    const actions: Record<string, () => void> = {
      Enter: () => void take(),
      ' ': () => void next(),
      n: () => void next(),
      q: () => selection && queueSelection(selection),
      b: toggleBlack,
      Escape: () => (confirming ? setConfirming(null) : toggleBlack()),
      c: () => setTransition('cut'),
      f: () => setTransition('fade'),
      '?': () => setShowShortcuts(true),
    }
    if (/^[0-6]$/.test(key) && workspace === 'direct' && !event.altKey) {
      const stage = targetableStages(stages)[Number(key) - 1]
      if (key !== '0' && !stage) return
      event.preventDefault()
      changeTargets(!stage ? null : targets === null ? [stage.id] : toggleTarget(stages, targets, stage.id))
      return
    }
    const isArrow = key.startsWith('Arrow') && !control?.closest('[role="tablist"]')
    const action = isArrow ? () => moveInGrid(key) : actions[key]
    if (!action || workspace === 'sorties' && !['b', 'Escape', '?'].includes(key)) return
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
    { id: 'next', label: 'Suivant du déroulé', shortcut: 'N', run: () => void next() },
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
    { id: 'previews', label: 'Aperçu des sorties', run: () => setPreviewingOutputs(true) },
    ...(desktop ? [{ id: 'project', label: 'Projeter sur un écran', run: () => setProjectionStageId(previewStageId) }] : []),
    { id: 'theme', label: appTheme === 'dark' ? 'Interface claire' : 'Interface sombre', run: toggleTheme },
    { id: 'prefs', label: 'Préférences', shortcut: 'Ctrl+,', run: () => openPreferences('general') },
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
  const preparing = workspace === 'preparation'
  const canTake = Boolean(selection) && connected && !busy && !previewError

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

  const monitors = preparing ? (
    <div className="rg-monitors rg-monitors-single">{previewMonitor}</div>
  ) : (
    <div className="rg-monitors">
      {previewMonitor}
      <TakeBlock
        transition={transition}
        busy={busy}
        canTake={canTake}
        canNext={connected && !busy && queue.length > 0}
        nextReference={queue[0]?.reference ?? null}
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
        }
      />
    </div>
  )

  return (
    <div
      className={`rg-app${integratedTitleBar ? ' rg-app-with-titlebar' : ''}`}
      data-direct={directMode || undefined}
      onClick={releaseFocus}
    >
      <DesktopTitleBar />
      <TransportBar space={workspace} black={state.mode === 'black' || Boolean(state.publicBlack)} onToggleBlack={toggleBlack}>
        <Omnibox
          value={query}
          error={searchError}
          loading={searching}
          inputRef={searchInputRef}
          commands={commands}
          agendas={agendas.agendas}
          onChange={handleQueryChange}
          onSubmit={handleSubmit}
          onQueue={() => selection && queueSelection(selection)}
          onLoadAgenda={(id) => void agendas.load(id)}
          onOpenSong={handleOpenSong}
        />
        <div className="rg-segment rg-mode" role="group" aria-label="Mode d'envoi">
          <button
            type="button"
            aria-pressed={!liveOutputEnabled}
            title="Mode studio : un clic prépare l'aperçu, rien n'est diffusé"
            onClick={() => setLiveOutputEnabled(false)}
          >
            <Eye className="rg-icon-sm" aria-hidden="true" />
            <span>Studio</span>
          </button>
          <button
            type="button"
            className="rg-mode-direct"
            aria-pressed={liveOutputEnabled}
            title="Mode direct : chaque clic est diffusé"
            onClick={() => setLiveOutputEnabled(true)}
          >
            <Radio className="rg-icon-sm" aria-hidden="true" />
            <span>Direct</span>
          </button>
        </div>
        <ServiceClock />
        <ServiceTimer timer={timer} stages={stages} disabled={!connected} notify={notify} />
        <div className="rg-tools">
          <StudioLayoutToggles />
          {desktop ? (
            <Tooltip label="Projeter sur un écran">
              <button
                type="button"
                className="rg-btn rg-btn-icon rg-btn-quiet"
                aria-label="Projeter sur un écran"
                onClick={() => setProjectionStageId(previewStageId)}
              >
                <MonitorUp className="rg-icon" />
              </button>
            </Tooltip>
          ) : null}
          <Tooltip label="Aperçu des sorties">
            <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label="Aperçu des sorties" onClick={() => setPreviewingOutputs(true)}>
              <LayoutGrid className="rg-icon" />
            </button>
          </Tooltip>
          <BroadcastLinksPanel onOpenPreferences={openPreferences} />
          <ThemeSwitcher />
          <Tooltip label="Préférences (Ctrl+,)">
            <button
              type="button"
              className="rg-btn rg-btn-icon rg-btn-quiet"
              aria-label="Préférences"
              onClick={() => openPreferences('general')}
            >
              <Settings2 className="rg-icon" />
            </button>
          </Tooltip>
        </div>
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
            <strong className="rg-ref">{confirming === 'take' ? previewReference : queue[0]?.reference}</strong> au
            programme ?
          </span>
          <button
            type="button"
            className="rg-btn"
            onClick={() => void (confirming === 'take' ? take(undefined, true) : next(true))}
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
          grid={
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
              onSourceChange={setSource}
              onColumnsChange={setColumns}
              onSelect={handleSlideSelect}
              onQueue={handleSlideQueue}
              onSend={handleSlideSend}
            />
          }
          navigator={
            <Navigator
              tab={navigatorTab}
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
                  onQueryChange={songs.setQuery}
                  onOpen={handleOpenSong}
                  onQueue={handleQueueSong}
                  onLoadSong={loadSong}
                  onSave={handleSaveSong}
                  onDelete={handleDeleteSong}
                  onImport={(files) => void songs.importFiles(files)}
                />
              }
              agendas={
                <AgendaPanel
                  agendas={agendas.agendas}
                  selectedAgenda={agendas.selectedAgenda}
                  missingSongs={agendas.missingSongs}
                  candidates={screenRequests}
                  onPreviewItem={(item) => choose({ ...fromQueue({ ...item, id: '', addedAt: 0 }), queueId: null })}
                  queue={queue}
                  busy={busy}
                  onRefresh={() => void agendas.refresh()}
                  onSelect={(id) => void agendas.select(id)}
                  onSaveNew={agendas.saveNew}
                  onUpdate={agendas.update}
                  onDelete={agendas.remove}
                  onLoad={agendas.load}
                  onImport={agendas.importFile}
                  onExport={agendas.exportFile}
                />
              }
            />
          }
          side={
            <div className="rg-side">
              <Inspector
                reference={previewReference}
                isSong={Boolean(selection?.verse.song)}
                verses={previewState?.verses ?? []}
                loading={previewLoading}
                error={previewError}
                content={content}
                inQueue={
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
              agendas={agendas.agendas}
              selectedId={selection?.queueId ?? null}
              stages={stages}
              busy={busy}
              onSelect={(item) => choose(fromQueue(item))}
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
      {notice ? <Toast message={notice.message} tone={notice.tone} /> : null}
    </div>
  )
}
