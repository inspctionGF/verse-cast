import { queuedVerseToAgendaItem, type AgendaVerseItem, type ServiceAgenda } from './agenda-types.js'
import type { QueuedVerse } from './session-types.js'
import { MAX_TIMER_STEPS, type TimerStep } from './timer.js'

export type ServiceItemKind = 'section' | 'step' | 'card' | 'song' | 'verse'

/** Une partie regroupe ce qui la suit ; un temps (offrande, message) dure sans rien projeter. */
export function serviceItemKind(item: Pick<AgendaVerseItem, 'kind' | 'card' | 'song'>): ServiceItemKind {
  return item.kind ?? (item.card ? 'card' : item.song ? 'song' : 'verse')
}

export const isProjectable = (item: Pick<AgendaVerseItem, 'kind'>): boolean => !item.kind

export const createServiceItemId = (): string => `el-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

const midnight = 24 * 60
const parseClock = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours! * 60 + minutes!
}
export const formatClock = (minutes: number): string => {
  const total = ((Math.round(minutes) % midnight) + midnight) % midnight
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

export interface ServicePlan {
  /** Durée totale prévue, en minutes. */
  total: number
  /** Heure de fin estimée ; `null` sans heure de début. */
  endsAt: string | null
  /** Pour chaque élément : heure de passage, et durée de la partie si c'en est une. */
  rows: Array<{ at: string | null; sectionMinutes: number | null }>
}

/** Horaires d'un service. Une partie dure la somme de ses éléments. */
export function planService({ items, startsAt }: Pick<ServiceAgenda, 'items' | 'startsAt'>): ServicePlan {
  const start = startsAt ? parseClock(startsAt) : null
  let elapsed = 0
  let section = -1
  const rows: ServicePlan['rows'] = []
  items.forEach((item, index) => {
    rows.push({ at: start === null ? null : formatClock(start + elapsed), sectionMinutes: item.kind === 'section' ? 0 : null })
    if (item.kind === 'section') {
      section = index
      return
    }
    const minutes = item.minutes ?? 0
    elapsed += minutes
    if (section >= 0) rows[section]!.sectionMinutes! += minutes
  })
  return { total: elapsed, endsAt: start === null || elapsed === 0 ? null : formatClock(start + elapsed), rows }
}

/** Ce qui part au Direct : les éléments projetables, avec le nom de leur partie. */
export function serviceToQueueItems(items: AgendaVerseItem[]): Array<AgendaVerseItem & Pick<QueuedVerse, 'section'>> {
  let section: string | undefined
  return items.flatMap((item) => {
    if (item.kind === 'section') section = item.reference
    return isProjectable(item) ? [{ ...item, section }] : []
  })
}

/**
 * Reporte dans le service ce qui a changé au Direct : ordre, ajouts et retraits.
 * Parties, temps et éléments ajoutés au service depuis restent devant l'élément qu'ils précédaient.
 */
export function mergeLiveOrder(items: AgendaVerseItem[], live: QueuedVerse[], loadedIds: string[]): AgendaVerseItem[] {
  const liveIds = new Set(live.map((item) => item.sourceId))
  const loaded = new Set(loadedIds)
  const before = new Map<string, AgendaVerseItem[]>()
  let kept: AgendaVerseItem[] = []
  for (const item of items) {
    if (item.id && liveIds.has(item.id)) {
      before.set(item.id, kept)
      kept = []
    } else if (!isProjectable(item) || !item.id || !loaded.has(item.id)) kept.push(item)
  }
  const originals = new Map(items.map((item) => [item.id, item]))
  const merged = live.flatMap((item) => {
    const original = item.sourceId ? originals.get(item.sourceId) : undefined
    return original ? [...(before.get(item.sourceId!) ?? []), original] : [queuedVerseToAgendaItem(item)]
  })
  return [...merged, ...kept]
}

/** Étapes du Minuteur : tout ce qui a une durée. Au-delà de sa limite, une étape par partie. */
export function serviceToTimerSteps(service: Pick<ServiceAgenda, 'items' | 'startsAt'>): TimerStep[] {
  const { items } = service
  const { rows } = planService(service)
  const timed = items.flatMap((item, index) => (item.minutes ? [{ id: item.id ?? `etape-${index}`, label: item.reference.slice(0, 80), minutes: item.minutes }] : []))
  if (timed.length <= MAX_TIMER_STEPS) return timed
  return items
    .flatMap((item, index) => (rows[index]!.sectionMinutes ? [{ id: item.id ?? `etape-${index}`, label: item.reference.slice(0, 80), minutes: rows[index]!.sectionMinutes! }] : []))
    .slice(0, MAX_TIMER_STEPS)
}

const part = (reference: string): AgendaVerseItem => ({ kind: 'section', reference, translation: '', dual: false })
const step = (reference: string, minutes: number): AgendaVerseItem => ({ kind: 'step', reference, translation: '', dual: false, minutes })

/** Modèles fournis, pour ne pas partir d'une page blanche. */
export const SERVICE_TEMPLATES: ReadonlyArray<{ id: string; name: string; items: AgendaVerseItem[] }> = [
  {
    id: 'dimanche',
    name: 'Culte du dimanche',
    items: [
      part('Accueil'),
      step('Mot de bienvenue', 5),
      part('Louange'),
      step('Prière', 5),
      part('Message'),
      step('Prédication', 40),
      part('Conclusion'),
      step('Offrande et annonces', 10),
      step('Bénédiction', 5),
    ],
  },
  {
    id: 'priere',
    name: 'Réunion de prière',
    items: [part('Ouverture'), step('Lecture et introduction', 10), part('Prière'), step('Temps de prière', 40), part('Clôture'), step('Bénédiction', 5)],
  },
]
