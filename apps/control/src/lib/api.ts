import type {
  AgendaExport,
  DisplayState,
  DisplayTransition,
  HistoryEntry,
  NetworkInfo,
  NdiRuntimeState,
  AppPreferences,
  QueuedVerse,
  SearchResult,
  Song,
  SongCue,
  SongInput,
  SongSummary,
  SongUsage,
  ServiceAgenda,
  ServiceAgendaSummary,
  AgendaVerseItem,
  StageConfig,
  StageDisplayState,
  MediaItem,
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
    throw new Error(hint)
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Erreur réseau.' }))
    throw new Error(error.error ?? `Erreur ${response.status}`)
  }
  return response.json() as Promise<T>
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
  options: DisplayOptions = {},
): Promise<{ verses: VersePayload[]; layout: 'single' | 'dual' }> {
  const params = new URLSearchParams({ ref, translation })
  if (options.dual) params.set('dual', 'true')
  if (options.song) {
    params.set('song', options.song.id)
    params.set('slide', String(options.song.slide))
  }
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
): Promise<{ ok: boolean; queue: QueuedVerse[] }> {
  return requestJson('/api/queue', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ref, translation, dual, secondaryTranslation, song, stageIds }),
  })
}

export interface QueueRequest {
  reference: string
  translation: string
  dual: boolean
  secondaryTranslation?: string
  song?: SongCue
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

export function removeFromQueue(id: string): Promise<{ ok: boolean; queue: QueuedVerse[] }> {
  return requestJson(`/api/queue/${id}`, { method: 'DELETE' })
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

export function fetchAgenda(id: string): Promise<{ agenda: ServiceAgenda; missingSongs: string[] }> {
  return requestJson(`/api/agendas/${encodeURIComponent(id)}`)
}

export function saveAgenda(
  name: string,
  items: AgendaVerseItem[],
  description?: string,
): Promise<{ ok: boolean; agenda: ServiceAgenda }> {
  return requestJson('/api/agendas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, items, description }),
  })
}

export function updateAgenda(
  id: string,
  patch: { name?: string; description?: string; items?: AgendaVerseItem[] },
): Promise<{ ok: boolean; agenda: ServiceAgenda }> {
  return requestJson(`/api/agendas/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  })
}

export function deleteAgenda(id: string): Promise<{ ok: boolean }> {
  return requestJson(`/api/agendas/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function importAgendaFile(
  payload: unknown,
): Promise<{ ok: boolean; agenda: ServiceAgenda }> {
  return requestJson('/api/agendas/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export function loadAgendaIntoQueue(id: string): Promise<{
  ok: boolean
  queue: QueuedVerse[]
  truncated?: number
  message?: string
}> {
  return requestJson(`/api/agendas/${encodeURIComponent(id)}/load`, { method: 'POST' })
}

/** Télécharge l'agenda avec les paroles des chants qu'il contient. */
export async function downloadAgendaFile(id: string): Promise<void> {
  const agenda = await requestJson<AgendaExport>(`/api/agendas/${encodeURIComponent(id)}/export`)
  const blob = new Blob([JSON.stringify(agenda, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${agenda.name.replace(/[^\w\-]+/g, '_')}.versecast-agenda.json`
  anchor.click()
  URL.revokeObjectURL(url)
}

export function fetchSongs(query = ''): Promise<{ songs: SongSummary[] }> {
  return requestJson(`/api/songs?${new URLSearchParams({ q: query })}`)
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

export function importSongFiles(files: Array<{ filename: string; content: string }>): Promise<{
  imported: Song[]
  duplicates: string[]
  errors: Array<{ filename: string; error: string }>
}> {
  return requestJson('/api/songs/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ files }),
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
