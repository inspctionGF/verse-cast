import {
  VERSE_CAST_API_PORT,
  VERSE_CAST_CONTROL_PORT,
  VERSE_CAST_RENDERER_PORT,
} from './ports.js'

/** WebSocket API — en dev, les apps Vite (3848/3849) se connectent directement au serveur 3847. */
export function verseCastWsUrl(): string {
  if (typeof window === 'undefined') {
    return `ws://127.0.0.1:${VERSE_CAST_API_PORT}/ws`
  }

  const host = window.location.hostname || '127.0.0.1'
  const port = Number(window.location.port)

  if (port === VERSE_CAST_CONTROL_PORT || port === VERSE_CAST_RENDERER_PORT) {
    return `ws://${host}:${VERSE_CAST_API_PORT}/ws`
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.host}/ws`
}

/** URL absolue pour les fichiers utilisateur (/uploads/...) servis par l'API en dev multi-ports. */
export function verseCastAssetUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined
  if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) {
    return url
  }

  let normalized = url.startsWith('/') ? url : `/${url}`
  if (normalized.startsWith('/assets/')) {
    normalized = normalized.replace(/^\/assets\//, '/uploads/')
  }

  if (typeof window === 'undefined') {
    return normalized
  }

  const port = Number(window.location.port)
  if (port === VERSE_CAST_CONTROL_PORT || port === VERSE_CAST_RENDERER_PORT) {
    const host = window.location.hostname || '127.0.0.1'
    return `${window.location.protocol}//${host}:${VERSE_CAST_API_PORT}${normalized}`
  }

  return normalized
}

/** Adresse dont le navigateur accepte de lire les pixels : celle de la page, relayée au serveur en développement. */
export function verseCastPixelUrl(url: string | null | undefined): string | undefined {
  const absolute = verseCastAssetUrl(url)
  return url && /^(data|https?):/.test(url) ? absolute : absolute?.replace(/^https?:\/\/[^/]+/, '')
}

export const isVideoUrl = (url: string | null | undefined): boolean => /\.(mp4|webm)$/i.test(url ?? '')
