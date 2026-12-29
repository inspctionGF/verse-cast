import type {
  DisplayState,
  DisplayTransition,
  HistoryEntry,
  NetworkInfo,
  NdiRuntimeState,
  AppPreferences,
  QueuedVerse,
  SearchResult,
  SlideCard,
  Song,
  SongCue,
  SongInput,
  SongSummary,
  SongUsage,
  Songbook,
  SongbookDetail,
  SongbookInput,
  SongbookImportResponse,
  BibleImportResponse,
  CatalogResponse,
  CatalogImportRequest,
  CatalogImportResponse,
  ServiceAgenda,
  ServiceAgendaSummary,
  ServiceFilePreview,
  ServiceOpenMode,
  AgendaVerseItem,
  StageConfig,
  StageDisplayState,
  AutoplayState,
  ControlCommand,
  MediaItem,
  MediaLayer,
  ObsConnection,
  ObsScenes,
  OscSettings,
  OscStatus,
  JournalEntry,
  ObsFit,
  ReadinessReport,
  SongProposal,
  MediaKind,
  MediaSourceId,
  OnlineMedia,
  StageRegistry,
  StageRole,
  StageThemeDraft,
  StagesRuntimeResponse,
  ProgramState,
  ThemeConfig,
  ThemeDraft,
  ThemePreset,
  TimerAction,
  TimerSettings,
  TimerState,
  Translation,
  VersePayload,
  VerseResult,
  BookTreeItem,
  BackupCategory,
  BackupRequest,
  BackupResponse,
  BackupStatusResponse,
  RestoreResponse,
  ProgressStreamEvent,
  TaskProgress,
} from '@verse-cast/shared'
import { normalizeThemeConfig, verseCastWsUrl } from '@verse-cast/shared'

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, init)
  } catch (error) {
    const hint =
      error instanceof TypeError
        ? 'Connexion au serveur impossible. Vérifiez que VerseCast est lancé.'
        : 'Erreur réseau.'
    throw new Error(hint, { cause: error })
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Erreur réseau.' }))
    throw new Error(error.error ?? `Erreur ${response.status}`)
  }
  return response.json() as Promise<T>
}

/** Lit une réponse en flux NDJSON : chaque ligne est un avancement, puis le résultat ou l'erreur. */
async function requestProgress<T>(url: string, init: RequestInit, onProgress: (progress: TaskProgress) => void): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, init)
  } catch (error) {
    const hint =
      error instanceof TypeError
        ? 'Connexion au serveur impossible. Vérifiez que VerseCast est lancé.'
        : 'Erreur réseau.'
    throw new Error(hint, { cause: error })
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: `Erreur ${response.status}` }))
    throw new Error(error.error ?? `Erreur ${response.status}`)
  }
  const reader = response.body?.getReader()
  if (!reader) throw new Error('Réponse du serveur illisible.')
  const decoder = new TextDecoder()
  let buffer = ''
  let result: T | undefined
  let hasResult = false
  let failure: string | null = null
  const handle = (line: string) => {
    if (!line.trim()) return
    let event: ProgressStreamEvent<T>
    try {
      event = JSON.parse(line) as ProgressStreamEvent<T>
    } catch {
      throw new Error('Réponse du serveur illisible.')
    }
    if (event.type === 'progress') onProgress(event.progress)
    else if (event.type === 'result') {
      result = event.result
      hasResult = true
    } else if (event.type === 'error') failure = event.error
  }
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let newline = buffer.indexOf('\n')
    while (newline >= 0) {
      handle(buffer.slice(0, newline))
      buffer = buffer.slice(newline + 1)
      newline = buffer.indexOf('\n')
    }
  }
  buffer += decoder.decode()
  if (buffer.trim()) handle(buffer)
  if (failure) throw new Error(failure)
  if (!hasResult) throw new Error('Opération interrompue avant la fin.')
  return result as T
}

export function fetchTranslations(): Promise<Translation[]> {
  return requestJson('/api/translations')
}

export function fetchBooks(translation: string): Promise<BookTreeItem[]> {
  return requestJson(`/api/books?translation=${encodeURIComponent(translation)}`)
}

export function searchVerses(query: string, translation: string): Promise<SearchResult[]> {
  const params = new URLSearchParams({ q: query, translation })
  return requestJson(`/api/search?${params}`)
}

export function searchVersesAll(query: string): Promise<SearchResult[]> {
  const params = new URLSearchParams({ q: query })
  return requestJson(`/api/search/all?${params}`)
}

export function fetchChapter(
  translation: string,
  bookOrder: number,
  chapter: number,
): Promise<VerseResult[]> {
  const params = new URLSearchParams({
    translation,
    book: String(bookOrder),
    chapter: String(chapter),
  })
  return requestJson(`/api/chapter?${params}`)
}

export async function fetchGoogleFonts(): Promise<string[]> {
  const data = await requestJson<{ families: string[] }>('/api/fonts/google')
  return data.families
}

export function fetchNetworkInfo(): Promise<NetworkInfo> {
  return requestJson('/api/network')
}

export function fetchThemes(): Promise<{
  activeThemeId: string
  presets: ThemePreset[]
  activeTheme: ThemePreset['theme']
  themeDraft: ThemeDraft | null
}> {
  return requestJson('/api/themes')
}

export function setActiveTheme(themeId: string): Promise<{ ok: boolean; state: DisplayState }> {
  return requestJson('/api/themes/active', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ themeId }),
  })
}

export function fetchStageTheme(
  stageId: string,
  themeId?: string,
): Promise<{
  stageId: string
  themeId: string
  theme: ThemeConfig
  draft: StageThemeDraft | null
}> {
  const params = themeId ? `?themeId=${encodeURIComponent(themeId)}` : ''
  return requestJson(`/api/stages/${stageId}/theme${params}`)
}

export function updateCustomTheme(
  id: string,
  name: string,
  theme: ThemeConfig,
): Promise<{ ok: boolean; preset: ThemePreset; state: DisplayState }> {
  return requestJson(`/api/themes/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, theme }),
  })
}

export function saveCustomTheme(
  name: string,
  theme: ThemeConfig,
): Promise<{ ok: boolean; preset: ThemePreset }> {
  return requestJson('/api/themes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, theme }),
  })
}

export function uploadAsset(
  filename: string,
  data: string,
): Promise<{ ok: boolean; url: string; filename: string }> {
  return requestJson('/api/assets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename, data }),
  })
}

export function fetchVersePreview(
  ref: string,
  translation: string,
  options: DisplayOptions & { stage?: string } = {},
): Promise<{ verses: VersePayload[]; layout: 'single' | 'dual' }> {
  const params = new URLSearchParams({ ref, translation })
  if (options.dual) params.set('dual', 'true')
  if (options.song) {
    params.set('song', options.song.id)
    params.set('slide', String(options.song.slide))
  }
  if (options.stage) params.set('stage', options.stage)
  if (options.card) params.set('card', JSON.stringify(options.card))
  if (options.secondaryTranslation) {
    params.set('secondaryTranslation', options.secondaryTranslation)
  }
  return requestJson(`/api/verse/preview?${params}`)
}

export function fetchQueue(): Promise<{ queue: QueuedVerse[] }> {
  return requestJson('/api/queue')
}

export function addToQueue(
  ref: string,
  translation: string,
  dual: boolean,
  secondaryTranslation?: string,
  song?: SongCue,
  stageIds?: string[],
  repeat?: boolean,
  card?: SlideCard,
): Promise<{ ok: boolean; queue: QueuedVerse[] }> {
  return requestJson('/api/queue', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ref, translation, dual, secondaryTranslation, song, stageIds, repeat, card }),
  })
}

export interface QueueRequest {
  reference: string
  translation: string
  dual: boolean
  secondaryTranslation?: string
  song?: SongCue
  card?: SlideCard
  stageIds?: string[]
}

/** Ajoute plusieurs éléments d'un coup : tous, ou aucun si la place manque. */
export function addAllToQueue(items: QueueRequest[]): Promise<{ ok: boolean; queue: QueuedVerse[] }> {
  return requestJson('/api/queue/batch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: items.map(({ reference, ...item }) => ({ ...item, ref: reference })) }),
  })
}

/** `played` : l'élément vient d'être envoyé et reste visible parmi ceux déjà passés. */
export function removeFromQueue(id: string, played = false): Promise<{ ok: boolean; queue: QueuedVerse[] }> {
  return requestJson(`/api/queue/${id}${played ? '?played=1' : ''}`, { method: 'DELETE' })
}

export function clearQueue(): Promise<{ ok: boolean; queue: QueuedVerse[] }> {
  return requestJson('/api/queue', { method: 'DELETE' })
}

export function reorderQueue(ids: string[]): Promise<{ ok: boolean; queue: QueuedVerse[] }> {
  return requestJson('/api/queue/reorder', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids }),
  })
}

export function displayNextInQueue(
  transition?: DisplayTransition,
  stageIds?: string[],
): Promise<{ ok: boolean; state?: DisplayState; queue: QueuedVerse[] }> {
  return requestJson('/api/queue/next', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transition, stageIds }),
  })
}

export function fetchHistory(): Promise<{ history: HistoryEntry[] }> {
  return requestJson('/api/history')
}

export function fetchMedia(): Promise<{ media: MediaItem[] }> {
  return requestJson('/api/assets')
}

/** Pose un média derrière le texte ; `null` rend le fond du thème. */
export function sendMediaLayer(media: MediaLayer | null, options: { stageIds?: string[]; transition?: DisplayTransition } = {}): Promise<{ ok: boolean }> {
  return requestJson('/api/media-layer', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ media, ...options }),
  })
}

export function uploadMediaFile(file: File): Promise<{ url: string }> {
  return requestJson(`/api/assets/file?${new URLSearchParams({ name: file.name })}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: file,
  })
}

export type LibrarySources = { sources: Array<{ id: MediaSourceId; ready: boolean }> }

export function fetchLibrarySources(): Promise<LibrarySources> {
  return requestJson('/api/library/sources')
}

export function saveLibraryKey(source: MediaSourceId, key: string | null): Promise<LibrarySources> {
  return requestJson('/api/library/key', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ source, key }),
  })
}

export function searchOnlineMedia(source: MediaSourceId, q: string, kind: MediaKind, page: number): Promise<{ results: OnlineMedia[] }> {
  return requestJson(`/api/library/search?${new URLSearchParams({ source, q, kind, page: String(page) })}`)
}

export function importOnlineMedia(id: string): Promise<{ url: string }> {
  return requestJson('/api/library/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id }),
  })
}

/** Sans adresse : toutes les images importées qui ne servent pas. */
export function deleteMedia(urls?: string[]): Promise<{ deleted: number; kept: number }> {
  return requestJson('/api/assets', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ urls }),
  })
}

export function clearHistory(): Promise<{ history: HistoryEntry[] }> {
  return requestJson('/api/history', { method: 'DELETE' })
}

export function fetchSongUsage(days: number): Promise<{ songs: SongUsage[] }> {
  return requestJson(`/api/songs/usage?days=${days}`)
}

export const songUsageCsvUrl = (days: number) => `/api/songs/usage.csv?days=${days}`

/** Renvoie l'état complet à tous les écrans d'une sortie. */
export function syncStage(stageId: string): Promise<{ ok: boolean }> {
  return requestJson(`/api/stages/${encodeURIComponent(stageId)}/sync`, { method: 'POST' })
}

export interface DisplayOptions {
  dual?: boolean
  secondaryTranslation?: string
  song?: SongCue
  card?: SlideCard
  stageIds?: string[]
  transition?: DisplayTransition
}

export function fetchStagesRuntime(): Promise<StagesRuntimeResponse> {
  return requestJson('/api/stages')
}

export interface MonitorStateResponse {
  registry: StageRegistry
  program: ProgramState
  state: StageDisplayState
}

export function fetchMonitorState(stageId: string): Promise<MonitorStateResponse> {
  const query = new URLSearchParams({ stage: stageId })
  return requestJson(`/api/monitor/state?${query.toString()}`)
}

export function createStage(
  name: string,
  templateStageId?: string,
  role?: StageRole,
): Promise<StagesRuntimeResponse & { ok: boolean; stage: StageConfig }> {
  return requestJson('/api/stages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, templateStageId, role }),
  })
}

export function updateStage(
  stageId: string,
  patch: Partial<StageConfig>,
): Promise<StagesRuntimeResponse & { ok: boolean; stage: StageConfig }> {
  return requestJson(`/api/stages/${stageId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  })
}

export function deleteStage(stageId: string): Promise<StagesRuntimeResponse & { ok: boolean }> {
  return requestJson(`/api/stages/${stageId}`, { method: 'DELETE' })
}

export function setPreviewStage(stageId: string): Promise<{ ok: boolean; registry: StageRegistry }> {
  return requestJson('/api/stages/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stageId }),
  })
}

export function setLiveStageIds(stageIds: string[]): Promise<{ ok: boolean; registry: StageRegistry }> {
  return requestJson('/api/stages/live', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stageIds }),
  })
}

export function previewStageTheme(
  stageId: string,
  theme: ThemeConfig,
  themeId: string,
  live: boolean,
): Promise<{ ok: boolean }> {
  const body = JSON.stringify({ theme: normalizeThemeConfig(theme), themeId, live })
  return requestJson(`/api/stages/${stageId}/theme/preview`, {
    method: 'POST',
    // Le dernier réglage part même si l'on quitte la page ; le navigateur limite ce mode à 64 Ko.
    keepalive: body.length < 50_000,
    headers: { 'Content-Type': 'application/json' },
    body,
  })
}

export function setStageTheme(stageId: string, themeId: string): Promise<{ ok: boolean; stage: StageConfig }> {
  return requestJson(`/api/stages/${stageId}/theme`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ themeId }),
  })
}

/** Abandonne les réglages non enregistrés de la sortie. */
export function discardStageTheme(stageId: string): Promise<{ ok: boolean }> {
  return requestJson(`/api/stages/${stageId}/theme/draft`, { method: 'DELETE' })
}

export function deleteTheme(themeId: string): Promise<{ ok: boolean }> {
  return requestJson(`/api/themes/${themeId}`, { method: 'DELETE' })
}

export function setBlackMode(stageIds?: string[]): Promise<{ ok: boolean; state: DisplayState }> {
  return requestJson('/api/clear', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(stageIds ? { stageIds } : {}),
  })
}

export function toggleBlackMode(): Promise<{ ok: boolean; state: DisplayState }> {
  return requestJson('/api/clear', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ toggle: true }),
  })
}

export function resetDisplay(stageIds?: string[]): Promise<{ ok: boolean; state: DisplayState }> {
  return requestJson('/api/reset', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(stageIds ? { stageIds } : {}),
  })
}

export function flipDisplay(stageIds?: string[]): Promise<{ ok: boolean; state: DisplayState }> {
  return requestJson('/api/flip', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(stageIds ? { stageIds } : {}),
  })
}

export function fetchNdiState(): Promise<{ state: NdiRuntimeState; states: NdiRuntimeState[] }> {
  return requestJson('/api/ndi')
}

export function displayReference(
  ref: string,
  translation: string,
  options: DisplayOptions = {},
): Promise<{ ok: boolean; state: DisplayState }> {
  return requestJson('/api/display', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ref, translation, ...options }),
  })
}

export function displayVerses(
  verses: VerseResult[],
  translation: string,
  options: DisplayOptions = {},
): Promise<{ ok: boolean; state: DisplayState }> {
  const ref = verses.length >= 1 ? verses[0].reference : undefined
  return requestJson('/api/display', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ref, translation, ...options }),
  })
}

export function setNdiEnabled(enabled: boolean): Promise<NdiRuntimeState> {
  return requestJson<{ ok: boolean; state: NdiRuntimeState }>('/api/ndi', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled }),
  }).then((result) => result.state)
}

export function fetchPreferences(): Promise<{ preferences: AppPreferences }> {
  return requestJson('/api/preferences')
}

export function updatePreferences(
  partial: Partial<AppPreferences>,
): Promise<{ ok: boolean; preferences: AppPreferences; ndiState: NdiRuntimeState }> {
  return requestJson('/api/preferences', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(partial),
  })
}

export function getWsUrl(): string {
  return verseCastWsUrl()
}

export function fetchAgendas(): Promise<{ agendas: ServiceAgendaSummary[] }> {
  return requestJson('/api/agendas')
}

export function fetchAgenda(id: string): Promise<{ agenda: ServiceAgenda; missingSongs: string[]; problems: Record<string, string> }> {
  return requestJson(`/api/agendas/${encodeURIComponent(id)}`)
}

export function saveAgenda(
  name: string,
  items: AgendaVerseItem[],
  description?: string,
  options: Pick<ServiceAgenda, 'startsAt' | 'template'> = {},
): Promise<{ ok: boolean; agenda: ServiceAgenda; problems: Record<string, string> }> {
  return requestJson('/api/agendas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, items, description, ...options }),
  })
}

export function updateAgenda(
  id: string,
  patch: Partial<Pick<ServiceAgenda, 'name' | 'description' | 'items' | 'startsAt' | 'template'>>,
): Promise<{ ok: boolean; agenda: ServiceAgenda; problems: Record<string, string> }> {
  return requestJson(`/api/agendas/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  })
}

export function deleteAgenda(id: string): Promise<{ ok: boolean }> {
  return requestJson(`/api/agendas/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

/** Reporte dans le service joué ce qui a changé au Direct. */
export function reportToService(): Promise<{ ok: boolean; agenda: ServiceAgenda }> {
  return requestJson('/api/session/service', { method: 'POST' })
}

/** Envoie un fichier .vsct ou .json : le serveur le vérifie et décrit son contenu, sans rien ajouter. */
export function inspectServiceFile(file: Blob): Promise<ServiceFilePreview> {
  return requestJson('/api/services/open', {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: file,
  })
}

export function openServiceFile(token: string, mode: ServiceOpenMode): Promise<{ ok: boolean; agenda: ServiceAgenda }> {
  return requestJson(`/api/services/open/${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode }),
  })
}

export function discardServiceFile(token: string): Promise<{ ok: boolean }> {
  return requestJson(`/api/services/open/${encodeURIComponent(token)}`, { method: 'DELETE' })
}

export function fetchServiceFileInfo(id: string): Promise<{ mediaCount: number; mediaBytes: number }> {
  return requestJson(`/api/agendas/${encodeURIComponent(id)}/file-info`)
}

/** Télécharge le service complet : agenda, chants, thèmes et médias. */
export function downloadServiceFile(id: string): void {
  const anchor = document.createElement('a')
  anchor.href = `/api/agendas/${encodeURIComponent(id)}/file`
  anchor.download = ''
  anchor.click()
}

export function loadAgendaIntoQueue(id: string): Promise<{
  ok: boolean
  queue: QueuedVerse[]
  truncated?: number
  message?: string
}> {
  return requestJson(`/api/agendas/${encodeURIComponent(id)}/load`, { method: 'POST' })
}

export function fetchSongs(query = '', songbook?: string | null): Promise<{ songs: SongSummary[] }> {
  const params = new URLSearchParams({ q: query })
  if (songbook) params.set('songbook', songbook)
  return requestJson(`/api/songs?${params}`)
}

/** `unfiled` : nombre de chants sans recueil. */
export function fetchSongbooks(): Promise<{ songbooks: Songbook[]; unfiled: number }> {
  return requestJson('/api/songbooks')
}

export function fetchSongbook(id: string): Promise<SongbookDetail> {
  return requestJson(`/api/songbooks/${encodeURIComponent(id)}`)
}

export function createSongbook(input: SongbookInput): Promise<{ ok: boolean; songbook: Songbook }> {
  return requestJson('/api/songbooks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
}

export function updateSongbook(id: string, input: SongbookInput): Promise<{ ok: boolean; songbook: Songbook }> {
  return requestJson(`/api/songbooks/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
}

export function deleteSongbook(id: string): Promise<{ ok: boolean }> {
  return requestJson(`/api/songbooks/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function addSongsToSongbook(id: string, songIds: string[]): Promise<{ ok: boolean; added: number; already: number; songbook: Songbook }> {
  return requestJson(`/api/songbooks/${encodeURIComponent(id)}/songs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ songIds }),
  })
}

export function removeSongFromSongbook(id: string, songId: string): Promise<{ ok: boolean; songbook: Songbook }> {
  return requestJson(`/api/songbooks/${encodeURIComponent(id)}/songs/${encodeURIComponent(songId)}`, { method: 'DELETE' })
}

export function setSongSongbooks(songId: string, songbookIds: string[]): Promise<{ ok: boolean; songbookIds: string[] }> {
  return requestJson(`/api/songs/${encodeURIComponent(songId)}/songbooks`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ songbookIds }),
  })
}

export function fetchCatalog(): Promise<CatalogResponse> {
  return requestJson('/api/catalog')
}

export function importCatalog(
  items: CatalogImportRequest,
  onProgress?: (progress: TaskProgress) => void,
): Promise<{ ok: boolean } & CatalogImportResponse> {
  const init: RequestInit = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(items),
  }
  if (!onProgress) return requestJson('/api/catalog/import', init)
  return requestProgress('/api/catalog/import?progress=1', init, onProgress)
}

export function importSongbookFile(file: File): Promise<{ ok: boolean } & SongbookImportResponse> {
  return requestJson(`/api/songbooks/import?filename=${encodeURIComponent(file.name)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: file,
  })
}

export function importBibleFile(file: File): Promise<{ ok: boolean } & BibleImportResponse> {
  return requestJson(`/api/bibles/import?filename=${encodeURIComponent(file.name)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: file,
  })
}

export function deleteImportedBible(code: string): Promise<{ ok: boolean }> {
  return requestJson(`/api/bibles/imported/${encodeURIComponent(code)}`, { method: 'DELETE' })
}

export function fetchSong(id: string): Promise<{ song: Song }> {
  return requestJson(`/api/songs/${encodeURIComponent(id)}`)
}

export function createSong(input: SongInput): Promise<{ ok: boolean; song: Song }> {
  return requestJson('/api/songs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
}

export function updateSong(id: string, input: SongInput): Promise<{ ok: boolean; song: Song }> {
  return requestJson(`/api/songs/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
}

export function deleteSong(id: string): Promise<{ ok: boolean }> {
  return requestJson(`/api/songs/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export interface SongImportResult {
  imported: Song[]
  duplicates: string[]
  errors: Array<{ filename: string; error: string }>
}

export function importSongFiles(files: Array<{ filename: string; content: string }>): Promise<SongImportResult> {
  return requestJson('/api/songs/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ files }),
  })
}

export function runCommand(command: ControlCommand): Promise<{ ok: boolean }> {
  return requestJson('/api/command', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  })
}

export function startAutoplay(options: Pick<AutoplayState, 'songId' | 'mode' | 'seconds' | 'loop'> & { slide: number; dual: boolean; restart?: boolean; stageIds?: string[] }): Promise<{ autoplay: AutoplayState }> {
  return requestJson('/api/autoplay', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options),
  })
}

export function stopAutoplay(): Promise<{ ok: boolean }> {
  return requestJson('/api/autoplay', { method: 'DELETE' })
}

export function fetchOsc(): Promise<OscStatus> {
  return requestJson('/api/osc')
}

export function saveOsc(settings: OscSettings): Promise<OscStatus> {
  return requestJson('/api/osc', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  })
}

type ObsRequest = Pick<ObsConnection, 'host' | 'port'> & { password?: string }

export function fetchObs(): Promise<{ host: string; port: number; hasPassword: boolean }> {
  return requestJson('/api/obs')
}

export function fetchObsScenes(connection: ObsRequest): Promise<ObsScenes> {
  return requestJson('/api/obs/scenes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(connection),
  })
}

export function saveObsSource(source: ObsRequest & { scene: string; name: string; url: string; width: number; height: number; fps: number; fit: ObsFit; locked: boolean }): Promise<{ result: 'created' | 'updated' }> {
  return requestJson('/api/obs/source', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(source),
  })
}

export function fetchJournal(): Promise<{ entries: JournalEntry[] }> {
  return requestJson('/api/journal')
}

export function clearJournal(): Promise<{ ok: boolean }> {
  return requestJson('/api/journal', { method: 'DELETE' })
}

export function fetchReadiness(): Promise<ReadinessReport> {
  return requestJson('/api/readiness')
}

export function removeProposal(id: string): Promise<{ proposals: SongProposal[] }> {
  return requestJson(`/api/songs/proposals/${id}`, { method: 'DELETE' })
}

export function detectEasyWorship(): Promise<{ found: boolean }> {
  return requestJson('/api/songs/easyworship')
}

/** Sans fichiers : l'EasyWorship installé sur cet ordinateur. */
export function importEasyWorship(files?: { songs: File; words: File }): Promise<SongImportResult> {
  return requestJson(`/api/songs/easyworship${files ? `?songs=${files.songs.size}` : ''}`, {
    method: 'POST',
    ...(files ? { headers: { 'Content-Type': 'application/octet-stream' }, body: new Blob([files.songs, files.words]) } : {}),
  })
}

export function runTimer(action: TimerAction): Promise<{ timer: TimerState }> {
  return requestJson('/api/timer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(action),
  })
}

export function updateTimer(patch: Partial<TimerSettings>): Promise<{ timer: TimerState }> {
  return requestJson('/api/timer', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  })
}

export function fetchBackupStatus(folder?: string): Promise<BackupStatusResponse> {
  const query = folder ? `?folder=${encodeURIComponent(folder)}` : ''
  return requestJson(`/api/backup${query}`)
}

export function startBackup(
  folder: string,
  categories: BackupRequest['categories'],
  onProgress?: (progress: TaskProgress) => void,
): Promise<BackupResponse> {
  const init: RequestInit = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ folder, categories }),
  }
  if (!onProgress) return requestJson('/api/backup', init)
  return requestProgress('/api/backup?progress=1', init, onProgress)
}

export function restoreBackup(
  folder: string,
  categories: BackupCategory[],
  onProgress?: (progress: TaskProgress) => void,
): Promise<RestoreResponse> {
  const init: RequestInit = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ folder, categories }),
  }
  if (!onProgress) return requestJson('/api/backup/restore', init)
  return requestProgress('/api/backup/restore?progress=1', init, onProgress)
}
