/** `full` : grand compte à rebours quand rien n'est au programme. `corner` : discret, avec le texte. */
export type TimerDisplay = 'hidden' | 'full' | 'corner'

export interface TimerStep {
  id: string
  label: string
  minutes: number
}

export interface TimerSettings {
  display: TimerDisplay
  /** Sorties qui montrent le minuteur. */
  stageIds: string[]
  hideAtZero: boolean
  /** Programme du culte, dans l'ordre. */
  steps: TimerStep[]
}

export interface TimerRun {
  label: string
  stepId: string | null
  /** Fin prévue ; `null` en pause. */
  endsAt: number | null
  /** Temps restant figé pendant la pause ; négatif si l'étape avait déjà débordé. */
  pausedMs: number
}

export interface TimerState extends TimerSettings {
  run: TimerRun | null
  /** Heure du serveur à l'envoi : un appareil mal réglé affiche quand même la bonne durée. */
  serverNow: number
}

/** Ce qu'une sortie reçoit : rien de plus que ce qu'elle doit dessiner. */
export interface TimerOverlayState {
  mode: Exclude<TimerDisplay, 'hidden'>
  run: TimerRun
  hideAtZero: boolean
  serverNow: number
}

export type TimerAction =
  | { type: 'start'; label: string; minutes: number }
  /** Heure locale du serveur, « 10:30 ». Une heure passée vise le lendemain. */
  | { type: 'start-until'; label: string; time: string }
  | { type: 'start-step'; stepId: string }
  | { type: 'next-step' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'adjust'; minutes: number }
  | { type: 'stop' }

export const MAX_TIMER_MINUTES = 24 * 60
export const MAX_TIMER_STEPS = 30
export const DEFAULT_TIMER_LABEL = 'Le culte commence dans'

const MINUTE = 60_000

export function createTimerSettings(): TimerSettings {
  return { display: 'hidden', stageIds: ['main'], hideAtZero: false, steps: [] }
}

export function timerRemaining(run: TimerRun, now: number): number {
  return run.endsAt === null ? run.pausedMs : run.endsAt - now
}

/** « 05:00 », « 1:05:00 », et « −02:10 » une fois le temps dépassé. */
export function formatTimer(ms: number): string {
  // La dernière seconde reste affichée jusqu'à son terme : 00:00 veut dire « terminé ».
  const seconds = Math.abs(Math.ceil(ms / 1000))
  const hours = Math.floor(seconds / 3600)
  const pad = (value: number) => String(value).padStart(2, '0')
  const text = `${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`
  return `${ms <= -1000 ? '−' : ''}${hours > 0 ? `${hours}:` : ''}${text}`
}

export function nextTimeOfDay(time: string, now: number): number | null {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(time)
  if (!match) return null
  const target = new Date(now)
  target.setHours(Number(match[1]), Number(match[2]), 0, 0)
  if (target.getTime() <= now) target.setDate(target.getDate() + 1)
  return target.getTime()
}

const startStep = (step: TimerStep, now: number): TimerRun => ({
  label: step.label,
  stepId: step.id,
  endsAt: now + step.minutes * MINUTE,
  pausedMs: 0,
})

/** `undefined` : l'action n'a pas de sens dans l'état actuel. `null` : le minuteur s'arrête. */
export function applyTimerAction(
  { run, steps }: Pick<TimerState, 'run' | 'steps'>,
  action: TimerAction,
  now: number,
): TimerRun | null | undefined {
  switch (action.type) {
    case 'start':
      return { label: action.label, stepId: null, endsAt: now + action.minutes * MINUTE, pausedMs: 0 }
    case 'start-until': {
      const endsAt = nextTimeOfDay(action.time, now)
      return endsAt === null ? undefined : { label: action.label, stepId: null, endsAt, pausedMs: 0 }
    }
    case 'start-step': {
      const step = steps.find((item) => item.id === action.stepId)
      return step && startStep(step, now)
    }
    case 'next-step': {
      // Sans étape en cours, « suivante » lance la première.
      const step = steps[steps.findIndex((item) => item.id === run?.stepId) + 1]
      return step && startStep(step, now)
    }
    case 'stop':
      return null
    case 'pause':
      return run?.endsAt == null ? undefined : { ...run, endsAt: null, pausedMs: run.endsAt - now }
    case 'resume':
      return !run || run.endsAt !== null ? undefined : { ...run, endsAt: now + run.pausedMs, pausedMs: 0 }
    case 'adjust': {
      const delta = action.minutes * MINUTE
      if (!run) return undefined
      return run.endsAt === null ? { ...run, pausedMs: run.pausedMs + delta } : { ...run, endsAt: run.endsAt + delta }
    }
  }
}

/** Heure de fin du programme si chaque étape restante dure le temps prévu. */
export function estimateTimerEnd({ run, steps }: Pick<TimerState, 'run' | 'steps'>, now: number): number | null {
  if (steps.length === 0) return null
  const following = steps.slice(steps.findIndex((step) => step.id === run?.stepId) + 1)
  const current = run ? Math.max(0, timerRemaining(run, now)) : 0
  return now + current + following.reduce((total, step) => total + step.minutes * MINUTE, 0)
}
