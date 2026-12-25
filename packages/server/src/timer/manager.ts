import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { z } from 'zod'
import {
  applyTimerAction,
  createTimerSettings,
  MAX_TIMER_MINUTES,
  MAX_TIMER_STEPS,
  type TimerAction,
  type TimerLook,
  type TimerOverlayState,
  type TimerRun,
  type TimerSettings,
  type TimerState,
} from '@verse-cast/shared'
import { getTimerPath } from '../paths.js'

const hexColor = z.string().regex(/^#[\da-f]{6}$/i)
const font = z.string().min(1).max(200)
const seconds = z.number().min(0).max(3600)

const lookSchema = z.object({
  followTheme: z.boolean(),
  color: hexColor,
  accent: hexColor,
  background: hexColor,
  timeFont: font,
  labelFont: font,
  size: z.number().min(40).max(1000).nullable(),
  align: z.enum(['left', 'center', 'right']),
  bold: z.boolean(),
  italic: z.boolean(),
  underline: z.boolean(),
  labelScale: z.number().min(0.3).max(3),
  format: z.enum(['auto', 'short', 'hours']),
  flash: z.enum(['never', 'critical', 'over']),
  showProgress: z.boolean(),
  showLabel: z.boolean(),
  showNext: z.boolean(),
  showClock: z.boolean(),
  clockSeconds: z.boolean(),
  clock12h: z.boolean(),
  animation: z.enum(['none', 'fade', 'slide', 'zoom']),
  animationMs: z.number().min(0).max(3000),
  warnAt: seconds,
  criticalAt: seconds,
  warnColor: hexColor,
  criticalColor: hexColor,
  overrun: z.boolean(),
  clockOnPause: z.boolean(),
})

export const timerSettingsSchema = z.object({
  onAir: z.array(z.string().min(1)).max(20),
  autoNext: z.boolean(),
  idealEnd: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .nullable(),
  look: lookSchema,
  display: z.enum(['hidden', 'full', 'corner']),
  stageIds: z.array(z.string().min(1)).max(20),
  hideAtZero: z.boolean(),
  steps: z
    .array(
      z.object({
        id: z.string().min(1).max(60),
        label: z.string().max(80),
        minutes: z.number().min(1).max(MAX_TIMER_MINUTES),
      }),
    )
    .max(MAX_TIMER_STEPS),
})

const storedTimer = z.object({
  // Un fichier plus ancien n'a pas tous les réglages : ceux qui manquent prennent leur valeur par défaut.
  settings: timerSettingsSchema.partial(),
  run: z
    .object({
      label: z.string(),
      stepId: z.string().nullable(),
      endsAt: z.number().nullable(),
      pausedMs: z.number(),
      up: z.boolean().optional(),
      totalMs: z.number().optional(),
    })
    .nullable(),
})

/** Un minuteur oublié la semaine dernière ne doit pas réapparaître à l'écran. */
const STALE_MS = 6 * 60 * 60_000

export class TimerManager {
  private settings: TimerSettings = createTimerSettings()
  private run: TimerRun | null = null
  private flashAt = 0
  private autoTimer: NodeJS.Timeout | null = null
  /** Prévient quand le programme avance de lui-même. */
  onAutoAdvance: ((state: TimerState) => void) | null = null

  constructor() {
    try {
      const stored = storedTimer.parse(JSON.parse(readFileSync(getTimerPath(), 'utf8')))
      this.settings = { ...this.settings, ...stored.settings }
      const { run } = stored
      this.run = run && (run.endsAt === null || run.endsAt > Date.now() - STALE_MS) ? run : null
    } catch {
      // Premier lancement ou fichier illisible : réglages par défaut.
    }
    // Sans minuteur en marche, un écran resté dessus depuis le dernier culte montrerait l'heure sans raison.
    if (!this.run) this.settings = { ...this.settings, onAir: [] }
    this.scheduleAdvance()
  }

  /** Un nouveau contenu prend la place du minuteur. Renvoie l'état s'il a changé. */
  release(stageIds?: string[]): TimerState | null {
    const onAir = stageIds ? this.settings.onAir.filter((id) => !stageIds.includes(id)) : []
    return onAir.length === this.settings.onAir.length ? null : this.updateSettings({ onAir })
  }

  getState(): TimerState {
    return { ...structuredClone(this.settings), run: this.run && { ...this.run }, serverNow: Date.now(), flashAt: this.flashAt }
  }

  updateSettings(patch: Partial<TimerSettings>): TimerState {
    this.settings = { ...this.settings, ...patch }
    return this.persist()
  }

  /** `null` si l'action est impossible dans l'état actuel. */
  apply(action: TimerAction): TimerState | null {
    if (action.type === 'flash') {
      this.flashAt = Date.now()
      return this.getState()
    }
    const next = applyTimerAction({ run: this.run, steps: this.settings.steps }, action, Date.now())
    if (next === undefined) return null
    this.run = next
    return this.persist()
  }

  /** Minuteur à dessiner sur une sortie. Le grand compte à rebours s'efface devant un texte. */
  overlayFor(stageId: string, hasContent: boolean, board = false): TimerOverlayState | undefined {
    const { display, stageIds, hideAtZero, look, steps } = this.settings
    const step = steps.findIndex((item) => item.id === this.run?.stepId)
    const common = {
      run: this.run && { ...this.run },
      look: { ...look },
      next: step >= 0 ? steps[step + 1]?.label || undefined : undefined,
      flashAt: this.flashAt,
      hideAtZero,
      serverNow: Date.now(),
    }
    if (board || this.settings.onAir.includes(stageId)) return { ...common, mode: 'board' }
    if (!this.run || display === 'hidden' || !stageIds.includes(stageId)) return undefined
    if (display === 'full' && hasContent) return undefined
    return { ...common, mode: display }
  }

  /** Minuteur en cours, sans condition d'affichage : le canevas décide de sa place. */
  clock(): { run: TimerRun; serverNow: number; look: TimerLook } | undefined {
    return this.run ? { run: { ...this.run }, serverNow: Date.now(), look: { ...this.settings.look } } : undefined
  }

  dispose(): void {
    if (this.autoTimer) clearTimeout(this.autoTimer)
    this.autoTimer = null
  }

  private scheduleAdvance(): void {
    this.dispose()
    const { autoNext, steps } = this.settings
    const index = steps.findIndex((step) => step.id === this.run?.stepId)
    if (!autoNext || !this.run?.endsAt || index < 0 || index >= steps.length - 1) return
    const wait = Math.max(0, this.run.endsAt - Date.now())
    this.autoTimer = setTimeout(() => {
      const state = this.apply({ type: 'next-step' })
      if (state) this.onAutoAdvance?.(state)
    }, wait)
    this.autoTimer.unref()
  }

  private persist(): TimerState {
    const path = getTimerPath()
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(`${path}.tmp`, JSON.stringify({ settings: this.settings, run: this.run }, null, 2), 'utf8')
    renameSync(`${path}.tmp`, path)
    this.scheduleAdvance()
    return this.getState()
  }
}
