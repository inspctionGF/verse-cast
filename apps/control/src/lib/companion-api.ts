import type {
  CompanionLoginResult,
  CompanionPreviewItem,
  CompanionPreviewResult,
  CompanionSetupResult,
  CompanionStatus,
  SearchResult,
  SlideCard, Songbook, SongCue, SongSlide, SongSummary,
  StagesRuntimeResponse,
} from '@verse-cast/shared'
import { COMPANION_TOKEN_HEADER } from '@verse-cast/shared'

async function companionRequest<T>(
  url: string,
  token: string | null,
  init?: RequestInit,
): Promise<T> {
  const headers = new Headers(init?.headers)
  if (token) {
    headers.set(COMPANION_TOKEN_HEADER, token)
  }
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let response: Response
  try {
    response = await fetch(url, { ...init, headers })
  } catch {
    throw new Error('Connexion au serveur impossible. Vérifiez le réseau local.')
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Erreur réseau.' }))
    throw new Error(error.error ?? `Erreur ${response.status}`)
  }

  return response.json() as Promise<T>
}

export function fetchCompanionStatus(): Promise<CompanionStatus> {
  return companionRequest('/api/companion/status', null)
}

export function setupCompanion(options: {
  enabled: boolean
  regenerate?: boolean
}): Promise<CompanionSetupResult> {
  return companionRequest('/api/companion/setup', null, {
    method: 'POST',
    body: JSON.stringify(options),
  })
}

export function loginCompanion(pin: string): Promise<CompanionLoginResult> {
  return companionRequest('/api/companion/login', null, {
    method: 'POST',
    body: JSON.stringify({ pin }),
  })
}

export function logoutCompanion(token: string): Promise<{ ok: boolean }> {
  return companionRequest('/api/companion/logout', token, { method: 'POST' })
}

export function fetchCompanionRuntime(token: string): Promise<StagesRuntimeResponse> {
  return companionRequest('/api/companion/runtime', token)
}

export function searchCompanionVerses(
  token: string,
  query: string,
  translation = 'LSG',
): Promise<SearchResult[]> {
  const params = new URLSearchParams({ q: query, translation })
  return companionRequest(`/api/companion/search?${params}`, token)
}

/** Chants d'un recueil, ou de toute la bibliothèque si `songbook` est absent et que `query` ne l'est pas. */
export function searchCompanionSongs(token: string, query: string, songbook?: string | null): Promise<{ songs: SongSummary[] }> {
  return companionRequest(`/api/companion/songs?${new URLSearchParams({ q: query, ...(songbook ? { songbook } : {}) })}`, token)
}

export type CompanionSongbook = Pick<Songbook, 'id' | 'name' | 'songCount'>

export function fetchCompanionSongbooks(token: string): Promise<{ songbooks: CompanionSongbook[]; unfiled: number }> {
  return companionRequest('/api/companion/songbooks', token)
}

export function fetchCompanionSong(token: string, id: string): Promise<{ title: string; slides: SongSlide[] }> {
  return companionRequest(`/api/companion/songs/${encodeURIComponent(id)}`, token)
}

export async function companionPreview(
  token: string,
  ref: string,
  translation: string,
  dual = false,
  secondaryTranslation?: string,
  song?: SongCue,
  card?: SlideCard,
): Promise<CompanionPreviewResult | null> {
  const headers = new Headers({ 'Content-Type': 'application/json' })
  headers.set(COMPANION_TOKEN_HEADER, token)

  let response: Response
  try {
    response = await fetch('/api/companion/preview', {
      method: 'POST',
      headers,
      body: JSON.stringify({ ref, translation, dual, secondaryTranslation, song, card }),
    })
  } catch {
    throw new Error('Connexion au serveur impossible. Vérifiez le réseau local.')
  }

  if (response.status === 404) return null

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Erreur réseau.' }))
    throw new Error(error.error ?? `Erreur ${response.status}`)
  }

  return response.json() as Promise<CompanionPreviewResult>
}

export function companionDisplay(token: string, { reference, ...item }: CompanionPreviewItem & { stageIds?: string[] }): Promise<{ ok: boolean }> {
  const { translation, dual, secondaryTranslation, song, card, stageIds } = item
  return companionRequest('/api/companion/display', token, {
    method: 'POST',
    body: JSON.stringify({ ref: reference, translation, dual, secondaryTranslation, song, card, stageIds }),
  })
}

export function companionNextInQueue(token: string): Promise<{ ok: boolean }> {
  return companionRequest('/api/companion/queue/next', token, { method: 'POST' })
}

/** Un second appui rend à la salle ce qui était affiché. */
export function companionToggleBlack(token: string): Promise<{ ok: boolean }> {
  return companionRequest('/api/companion/clear', token, { method: 'POST', body: '{"toggle":true}' })
}

export function companionReset(token: string): Promise<{ ok: boolean }> {
  return companionRequest('/api/companion/reset', token, { method: 'POST', body: '{}' })
}

/** Session sans code, accordée seulement sur l'ordinateur de la régie. */
export function openLocalCompanion(): Promise<CompanionLoginResult> {
  return companionRequest('/api/companion/local', null, { method: 'POST', body: '{}' })
}

export function proposeCompanionSong(token: string, song: { title: string; lyrics: string; from: string }): Promise<{ ok: boolean }> {
  return companionRequest('/api/companion/proposals', token, { method: 'POST', body: JSON.stringify(song) })
}
