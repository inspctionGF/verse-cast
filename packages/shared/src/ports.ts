/** Ports dédiés VerseCast — évite les conflits avec 3000 / 5173 (Vite, Next, etc.). */
export const VERSE_CAST_API_PORT = 3847
export const VERSE_CAST_CONTROL_PORT = 3848
export const VERSE_CAST_RENDERER_PORT = 3849

/** Préfixe HTTP des fichiers utilisateur (filigranes, images). Ne pas utiliser /assets/ (réservé aux bundles Vite). */
export const VERSE_CAST_UPLOADS_PREFIX = '/uploads'

export const VERSE_CAST_DEV_PORTS = [
  VERSE_CAST_API_PORT,
  VERSE_CAST_CONTROL_PORT,
  VERSE_CAST_RENDERER_PORT,
] as const

export function verseCastApiUrl(host = 'localhost'): string {
  return `http://${host}:${VERSE_CAST_API_PORT}`
}

export function verseCastControlUrl(host = 'localhost'): string {
  return `http://${host}:${VERSE_CAST_CONTROL_PORT}/`
}

export function verseCastRendererUrl(host = 'localhost'): string {
  return `http://${host}:${VERSE_CAST_RENDERER_PORT}/output/`
}

export function verseCastMonitorUrl(host = 'localhost'): string {
  return `http://${host}:${VERSE_CAST_CONTROL_PORT}/monitor?stage=main`
}
