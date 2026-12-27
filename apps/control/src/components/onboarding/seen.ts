const STORAGE_KEY = 'verse-cast:onboarding:v1'
const PROGRESS_KEY = 'verse-cast:onboarding:progress:v1'

/** Garde la mémoire de la session quand le stockage est indisponible. */
let seen: Set<string> | null = null

function read(): Set<string> {
  if (seen) return seen
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    seen = new Set(Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : [])
  } catch {
    seen = new Set()
  }
  return seen
}

export const hasSeen = (id: string): boolean => read().has(id)

export function markSeen(ids: readonly string[]): void {
  const known = read()
  if (ids.every((id) => known.has(id))) return
  ids.forEach((id) => known.add(id))
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...known]))
  } catch {
    /* localStorage indisponible */
  }
}

/** Étape où la visite s'est arrêtée, repérée par son titre : l'ordre des étapes peut changer d'une version à l'autre. */
export function readTourProgress(): string | null {
  try {
    return localStorage.getItem(PROGRESS_KEY)
  } catch {
    return null
  }
}

export function saveTourProgress(title: string | null): void {
  try {
    if (title === null) localStorage.removeItem(PROGRESS_KEY)
    else localStorage.setItem(PROGRESS_KEY, title)
  } catch {
    /* localStorage indisponible */
  }
}
