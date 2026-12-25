import { formatTimer, MAX_TIMER_MINUTES, timerRemaining, type TimerRun, type TimerStep } from './timer.js'

/** `auto` : 05:00 puis 1:05:00. `short` : 5:00. `hours` : 00:05:00. */
export type TimerFormat = 'auto' | 'short' | 'hours'
export type TimerFlash = 'never' | 'critical' | 'over'
export type TimerAnimation = 'none' | 'fade' | 'slide' | 'zoom'

/** Aspect et comportement du minuteur. */
export interface TimerLook {
  /** Sorties publiques : couleurs, police et fond du thème plutôt que ceux du minuteur. */
  followTheme: boolean
  color: string
  accent: string
  background: string
  timeFont: string
  labelFont: string
  /** Hauteur des chiffres en pixels ; `null` : la plus grande possible. */
  size: number | null
  align: 'left' | 'center' | 'right'
  bold: boolean
  italic: boolean
  underline: boolean
  /** Taille du nom, de l'heure et de la suite. */
  labelScale: number
  format: TimerFormat
  flash: TimerFlash
  showProgress: boolean
  showLabel: boolean
  showNext: boolean
  showClock: boolean
  clockSeconds: boolean
  clock12h: boolean
  animation: TimerAnimation
  animationMs: number
  /** Secondes restantes à partir desquelles le minuteur change de couleur ; 0 : jamais. */
  warnAt: number
  criticalAt: number
  warnColor: string
  criticalColor: string
  /** Continue en négatif au lieu de s'arrêter à 00:00. */
  overrun: boolean
  clockOnPause: boolean
}

export const DEFAULT_TIMER_LOOK: TimerLook = {
  followTheme: true,
  color: '#ffffff',
  accent: '#ffb84d',
  background: '#000000',
  timeFont: "'DM Sans', system-ui, sans-serif",
  labelFont: "'DM Sans', system-ui, sans-serif",
  size: null,
  align: 'center',
  bold: true,
  italic: false,
  underline: false,
  labelScale: 1,
  format: 'auto',
  flash: 'critical',
  showProgress: true,
  showLabel: true,
  showNext: true,
  showClock: true,
  clockSeconds: false,
  clock12h: false,
  animation: 'fade',
  animationMs: 300,
  warnAt: 60,
  criticalAt: 30,
  warnColor: '#ffb020',
  criticalColor: '#ff4d42',
  overrun: false,
  clockOnPause: false,
}

export type TimerPhase = 'normal' | 'warning' | 'critical' | 'over'

export interface TimerReading {
  text: string
  phase: TimerPhase
  /** Part écoulée, de 0 à 1 ; `null` sans durée connue. */
  progress: number | null
}

export function formatTimerAs(ms: number, format: TimerFormat): string {
  const text = formatTimer(ms)
  if (format === 'auto') return text
  const [, sign, digits] = /^(−?)(.*)$/.exec(text)!
  if (format === 'short') return `${sign}${digits!.replace(/^0(\d:)/, '$1')}`
  const parts = digits!.split(':')
  return sign + [...(parts.length < 3 ? ['00'] : []), ...parts].map((part) => part.padStart(2, '0')).join(':')
}

type ReadingRules = Pick<TimerLook, 'format' | 'overrun' | 'warnAt' | 'criticalAt'>

/** Ce qu'il faut afficher à cet instant, chronomètre compris. */
export function readTimer(run: TimerRun, now: number, rules: ReadingRules): TimerReading {
  const remaining = timerRemaining(run, now)
  if (run.up) {
    // L'arrondi se fait vers le bas : une seconde ne compte qu'une fois écoulée.
    return { text: formatTimerAs(Math.floor(Math.max(0, -remaining) / 1000) * 1000, rules.format), phase: 'normal', progress: null }
  }
  const phase = remaining <= 0 ? 'over' : remaining <= rules.criticalAt * 1000 ? 'critical' : remaining <= rules.warnAt * 1000 ? 'warning' : 'normal'
  return {
    text: formatTimerAs(rules.overrun ? remaining : Math.max(0, remaining), rules.format),
    phase,
    progress: run.totalMs ? Math.min(1, Math.max(0, 1 - remaining / run.totalMs)) : null,
  }
}

// --- Programme collé ---------------------------------------------------------------------------

const BULLET = /^\s*(?:[-*•–]|\d{1,2}[.)])\s+/
const CLOCK = /^(\d{1,2})\s*[:hH]\s*(\d{2})(?!\d)/
const RANGE_END = /^\s*(?:-|–|—|à|a|to)\s*(\d{1,2})\s*[:hH]\s*(\d{2})(?!\d)/i
const HOURS = /[\s(,;:–—-]*(\d{1,2})\s*h(?:eures?)?\s*(\d{1,2})?\s*(?:min(?:utes?)?|mn)?\s*\)?\s*$/i
const MINUTES = /[\s(,;:–—-]*(\d{1,3})\s*(?:minutes?|mins?|mn|min\.|')\s*\)?\s*$/i
/** Un nombre seul ne vaut une durée qu'après un séparateur : « Psaume 23 » reste un titre. */
const BARE = /\s*(?:\t|[;|:–—]|\s-)\s*(\d{1,3})\s*$/
const DEFAULT_STEP_MINUTES = 10

/** Lit un ordre du culte collé : « 10:00 Louange », « Prédication – 35 min », « Annonces : 5 ». */
export function parseTimerProgram(text: string): Array<Omit<TimerStep, 'id'>> {
  const rows: Array<{ label: string; start: number | null; minutes: number | null }> = []
  for (const line of text.split(/\r?\n/)) {
    let rest = line.replace(BULLET, '').trim()
    if (!rest) continue
    let start: number | null = null
    let minutes: number | null = null
    const clock = CLOCK.exec(rest)
    if (clock && Number(clock[1]) < 24 && Number(clock[2]) < 60) {
      start = Number(clock[1]) * 60 + Number(clock[2])
      rest = rest.slice(clock[0].length)
      const end = RANGE_END.exec(rest)
      if (end) {
        minutes = (Number(end[1]) * 60 + Number(end[2]) - start + 1440) % 1440 || null
        rest = rest.slice(end[0].length)
      }
      rest = rest.replace(/^[\s:.)|–—-]+/, '')
    }
    const duration = MINUTES.exec(rest) ?? BARE.exec(rest)
    const hours = duration ? null : HOURS.exec(rest)
    if (duration) minutes ??= Number(duration[1])
    if (hours) minutes ??= Number(hours[1]) * 60 + Number(hours[2] ?? 0)
    const found = duration ?? hours
    const label = (found ? rest.slice(0, found.index) : rest).trim()
    if (label || minutes) rows.push({ label: label.slice(0, 80), start, minutes })
  }
  return rows.map(({ label, start, minutes }, index) => {
    const following = rows[index + 1]?.start
    const gap = start !== null && following != null ? (following - start + 1440) % 1440 : 0
    return { label, minutes: Math.max(1, minutes ?? (gap || DEFAULT_STEP_MINUTES)) }
  })
}

// --- Programme en fichier ------------------------------------------------------------------------

export interface TimerProgram {
  steps: Array<Omit<TimerStep, 'id'>>
  idealEnd: string | null
  autoNext?: boolean
}

const PROGRAM_FORMAT = 'versecast-minuteur'
const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/

export const writeTimerProgram = (program: TimerProgram): string =>
  JSON.stringify({ format: PROGRAM_FORMAT, version: 1, ...program, steps: program.steps.map(({ label, minutes }) => ({ label, minutes })) }, null, 2)

/** Lit un programme VerseCast, ou un programme LyricDisplay (.ldsch). Une étape sans durée reçoit 10 minutes. */
export function readTimerProgram(text: string): TimerProgram {
  const unreadable = () => new Error('Ce fichier n’est pas un programme de minuteur.')
  let data: Record<string, unknown>
  try {
    data = JSON.parse(text) as Record<string, unknown>
  } catch {
    throw unreadable()
  }
  const isOurs = data?.format === PROGRAM_FORMAT
  const items = isOurs ? data.steps : data?.items
  if (!Array.isArray(items) || (!isOurs && data.format !== undefined && data.format !== 'lyricdisplay-schedule')) throw unreadable()
  const steps = (items as Array<Record<string, unknown>>).flatMap((item) => {
    const label = String(item?.label ?? item?.title ?? '').trim().slice(0, 80)
    const minutes = Number(item?.minutes ?? item?.durationMinutes ?? Number(item?.durationMs) / 60_000)
    if (!label && !(minutes > 0)) return []
    return [{ label, minutes: minutes > 0 && item.timed !== false ? Math.min(MAX_TIMER_MINUTES, Math.max(1, Math.round(minutes))) : DEFAULT_STEP_MINUTES }]
  })
  if (steps.length === 0) throw unreadable()
  const end = isOurs ? data.idealEnd : data.idealEndTime
  const auto = isOurs ? data.autoNext : data.autoStartNext
  return { steps, idealEnd: typeof end === 'string' && TIME_OF_DAY.test(end) ? end : null, ...(typeof auto === 'boolean' ? { autoNext: auto } : {}) }
}
