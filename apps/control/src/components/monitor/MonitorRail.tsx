import { DEFAULT_TIMER_LOOK, readTimer, timerRemaining, type TimerState } from '@verse-cast/shared'
import { useServerNow } from '../../hooks/useServerNow'

const HOUR = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
const LAST_MINUTE = 60_000

interface MonitorRailProps {
  timer: TimerState | null
  /** Suite immédiate, puis les éléments d'après. */
  upcoming: string[]
}

/** Bas du pupitre : ce qui vient, le temps qui reste, l'heure. */
export function MonitorRail({ timer, upcoming }: MonitorRailProps) {
  const now = useServerNow(timer)
  const run = timer?.run ?? null
  const remaining = run ? timerRemaining(run, now) : 0
  const step = timer?.steps.find((item) => item.id === run?.stepId)
  const late = !run?.up && remaining <= -1000
  const [next, ...later] = upcoming

  return (
    <footer className="pm-rail">
      {run && step ? (
        <progress
          className="pm-progress"
          aria-label={`Temps restant : ${run.label}`}
          data-late={late || undefined}
          max={step.minutes * 60_000}
          value={late ? step.minutes * 60_000 : Math.max(0, remaining)}
        />
      ) : null}
      <section className="pm-next">
        <h2>Ensuite</h2>
        {next ? <p>{next}</p> : <p data-empty>Rien de prévu</p>}
        {later.length > 0 ? <small>puis {later.join(', ')}</small> : null}
      </section>
      {run ? (
        <section className="pm-timer" role="timer" data-late={late || undefined} data-soon={(!late && !run.up && remaining < LAST_MINUTE) || undefined}>
          <h2>{run.endsAt === null ? `${run.label}, en pause` : late ? `${run.label}, temps dépassé` : run.label}</h2>
          <p>{readTimer(run, now, { ...(timer?.look ?? DEFAULT_TIMER_LOOK), overrun: true }).text}</p>
        </section>
      ) : null}
      <section className="pm-clock">
        <h2>Heure</h2>
        <p>{HOUR.format(now)}</p>
      </section>
    </footer>
  )
}

/** Rien à l'antenne : l'heure prend toute la place. */
export function MonitorIdleClock({ timer }: { timer: TimerState | null }) {
  const now = useServerNow(timer)
  return <time className="pm-idle-clock">{HOUR.format(now)}</time>
}
