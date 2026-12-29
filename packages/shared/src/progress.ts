/** Tâches longues qui annoncent leur avancement. */
export type ProgressTask = 'backup' | 'restore' | 'catalog'

export interface TaskProgress {
  task: ProgressTask
  /** Étape lisible : « Sauvegarde — Médias », « Téléchargement — Bible test ». */
  label: string
  /** Avancement global, de 0 à 1. */
  fraction: number
  /** Octets transférés et taille totale, quand elle est connue. */
  loaded?: number
  total?: number
}

/** Réponse en flux NDJSON (`?progress=1`) : des avancements, puis le résultat ou l'erreur. */
export type ProgressStreamEvent<T = unknown> =
  | { type: 'progress'; progress: TaskProgress }
  | { type: 'result'; result: T }
  | { type: 'error'; error: string }
