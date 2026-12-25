import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { z } from 'zod'
import {
  applyTimerAction,
  createTimerSettings,
  MAX_TIMER_MINUTES,
  MAX_TIMER_STEPS,
  type TimerAction,
  type TimerOverlayState,
  type TimerRun,
  type TimerSettings,
  type TimerState,
} from '@verse-cast/shared'
import { getTimerPath } from '../paths.js'

export const timerSettingsSchema = z.object({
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
  settings: timerSettingsSchema,
  run: z
    .object({
      label: z.string(),
      stepId: z.string().nullable(),
      endsAt: z.number().nullable(),
      pausedMs: z.number(),
    })
    .nullable(),
})

/** Un minuteur oublié la semaine dernière ne doit pas réapparaître à l'écran. */
const STALE_MS = 6 * 60 * 60_000

export class TimerManager {
  private settings: TimerSettings = createTimerSettings()
  private run: TimerRun | null = null

  constructor() {
    try {
      const stored = storedTimer.parse(JSON.parse(readFileSync(getTimerPath(), 'utf8')))
      this.settings = stored.settings
      const { run } = stored
      this.run = run && (run.endsAt === null || run.endsAt > Date.now() - STALE_MS) ? run : null
    } catch {
      // Premier lancement ou fichier illisible : réglages par défaut.
    }
  }

  getState(): TimerState {
    return { ...structuredClone(this.settings), run: this.run && { ...this.run }, serverNow: Date.now() }
  }

  updateSettings(patch: Partial<TimerSettings>): TimerState {
    this.settings = { ...this.settings, ...patch }
    return this.persist()
  }

  /** `null` si l'action est impossible dans l'état actuel. */
  apply(action: TimerAction): TimerState | null {
    const next = applyTimerAction({ run: this.run, steps: this.settings.steps }, action, Date.now())
    if (next === undefined) return null
    this.run = next
    return this.persist()
  }

  /** Minuteur à dessiner sur une sortie. Le grand compte à rebours s'efface devant un texte. */
  overlayFor(stageId: string, hasContent: boolean): TimerOverlayState | undefined {
    const { display, stageIds, hideAtZero } = this.settings
    if (!this.run || display === 'hidden' || !stageIds.includes(stageId)) return undefined
    if (display === 'full' && hasContent) return undefined
    return { mode: display, run: { ...this.run }, hideAtZero, serverNow: Date.now() }
  }

  /** Minuteur en cours, sans condition d'affichage : le canevas décide de sa place. */
  clock(): Pick<TimerState, 'serverNow'> & { run: TimerRun } | undefined {
    return this.run ? { run: { ...this.run }, serverNow: Date.now() } : undefined
  }

  private persist(): TimerState {
    const path = getTimerPath()
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(`${path}.tmp`, JSON.stringify({ settings: this.settings, run: this.run }, null, 2), 'utf8')
    renameSync(`${path}.tmp`, path)
    return this.getState()
  }
}
