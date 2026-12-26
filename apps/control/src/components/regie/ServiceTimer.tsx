import { useState } from 'react'
import { ArrowDown, ArrowUp, Hourglass, Pause, Play, Plus, SkipForward, Square, Trash2, X } from 'lucide-react'
import {
  DEFAULT_TIMER_LABEL,
  estimateTimerEnd,
  readTimer,
  MAX_TIMER_MINUTES,
  MAX_TIMER_STEPS,
  timerRemaining,
  type StageConfig,
  type TimerAction,
  type TimerDisplay,
  type TimerSettings,
  type TimerState,
  type TimerStep,
} from '@verse-cast/shared'
import { useNavigate } from 'react-router-dom'
import { useServerNow } from '../../hooks/useServerNow'
import { runTimer, updateTimer } from '../../lib/api'
import { Tooltip } from '../Tooltip'
import { Switch } from './Switch'
import { TimerTargets } from './TimerTargets'

interface ServiceTimerProps {
  timer: TimerState | null
  stages: StageConfig[]
  disabled: boolean
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void
}

const DISPLAYS: Array<{ value: TimerDisplay; label: string; hint: string }> = [
  { value: 'hidden', label: 'Masqué', hint: 'Visible seulement par la régie et le moniteur pasteur' },
  { value: 'full', label: 'Plein écran', hint: "Grand compte à rebours, tant que rien n'est au programme" },
  { value: 'corner', label: 'Coin', hint: 'En haut à droite, avec le texte à l’écran' },
]

const HOUR = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
const clampMinutes = (value: number) => Math.min(MAX_TIMER_MINUTES, Math.max(1, Math.round(value) || 1))

export function ServiceTimer({ timer, stages, disabled, notify }: ServiceTimerProps) {
  const [open, setOpen] = useState(false)
  const run = timer?.run ?? null
  const now = useServerNow(timer, open || Boolean(run?.endsAt))
  const remaining = run ? timerRemaining(run, now) : null
  const late = remaining !== null && !run?.up && remaining <= -1000
  const text = run && timer ? readTimer(run, now, { ...timer.look, overrun: true }).text : null

  return (
    <div className="rg-timer">
      <Tooltip label={open ? 'Fermer le minuteur' : 'Minuteur du culte'}>
        <button
          type="button"
          className="rg-btn rg-btn-quiet"
          aria-expanded={open}
          aria-controls="rg-timer-panel"
          aria-label="Minuteur du culte"
          data-late={late || undefined}
          onClick={() => setOpen(!open)}
        >
          <Hourglass className="rg-icon" />
          {text ? <span className="rg-mono">{text}</span> : null}
        </button>
      </Tooltip>
      {open && timer ? (
        <TimerPanel
          timer={timer}
          now={now}
          remaining={remaining}
          late={late}
          stages={stages}
          disabled={disabled}
          notify={notify}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </div>
  )
}

interface TimerPanelProps extends Omit<ServiceTimerProps, 'timer'> {
  timer: TimerState
  now: number
  remaining: number | null
  late: boolean
  onClose: () => void
}

/** Pas de rôle `dialog` : les raccourcis d'antenne, dont l'écran noir, doivent rester actifs. */
function TimerPanel({ timer, now, remaining, late, stages, disabled, notify, onClose }: TimerPanelProps) {
  const { run, steps, display, stageIds, hideAtZero } = timer
  const [label, setLabel] = useState(DEFAULT_TIMER_LABEL)
  const [minutes, setMinutes] = useState(5)
  const navigate = useNavigate()
  const [time, setTime] = useState('')
  const end = estimateTimerEnd(timer, now)
  const stepIndex = steps.findIndex((step) => step.id === run?.stepId)

  const fail = (error: unknown) => notify(error instanceof Error ? error.message : 'Minuteur indisponible.', 'error')
  const act = (action: TimerAction) => void runTimer(action).catch(fail)
  const set = (patch: Partial<TimerSettings>) => void updateTimer(patch).catch(fail)
  const setStep = (id: string, patch: Partial<TimerStep>) =>
    set({ steps: steps.map((step) => (step.id === id ? { ...step, ...patch } : step)) })
  const moveStep = (index: number, offset: 1 | -1) => {
    const next = [...steps]
    next.splice(index + offset, 0, ...next.splice(index, 1))
    set({ steps: next })
  }

  return (
    <section id="rg-timer-panel" className="rg-timer-panel vc-scroll" aria-label="Minuteur du culte">
      <header>
        <h2 className="rg-label">Minuteur du culte</h2>
        <span className="rg-spacer" />
        <button type="button" className="rg-btn" onClick={() => navigate('/minuteur')}>
          Tout régler
        </button>
        <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label="Fermer le minuteur" onClick={onClose}>
          <X className="rg-icon-sm" />
        </button>
      </header>

      <fieldset disabled={disabled}>
        {run && remaining !== null ? (
          <div className="rg-timer-run">
            <p>{run.label || 'Compte à rebours'}</p>
            <output className="rg-mono" data-late={late || undefined}>
              {readTimer(run, now, { ...timer.look, overrun: true }).text}
            </output>
            <p className="rg-hint">
              {run.endsAt === null ? 'En pause' : late ? 'Temps dépassé' : `Se termine à ${HOUR.format(run.endsAt)}`}
            </p>
            <div className="rg-timer-row">
              <button type="button" className="rg-btn" onClick={() => act({ type: run.endsAt === null ? 'resume' : 'pause' })}>
                {run.endsAt === null ? <Play className="rg-icon-sm" /> : <Pause className="rg-icon-sm" />}
                {run.endsAt === null ? 'Reprendre' : 'Pause'}
              </button>
              <button type="button" className="rg-btn" onClick={() => act({ type: 'adjust', minutes: -1 })}>
                − 1 min
              </button>
              <button type="button" className="rg-btn" onClick={() => act({ type: 'adjust', minutes: 1 })}>
                + 1 min
              </button>
              <button type="button" className="rg-btn" onClick={() => act({ type: 'stop' })}>
                <Square className="rg-icon-sm" />
                Arrêter
              </button>
            </div>
          </div>
        ) : (
          <div className="rg-timer-new">
            <label>
              Texte affiché
              <input value={label} maxLength={80} onChange={(event) => setLabel(event.target.value)} />
            </label>
            <div className="rg-timer-row">
              <label>
                Durée (minutes)
                <input
                  type="number"
                  min={1}
                  max={MAX_TIMER_MINUTES}
                  value={minutes}
                  onChange={(event) => setMinutes(clampMinutes(Number(event.target.value)))}
                />
              </label>
              <button type="button" className="rg-btn" onClick={() => act({ type: 'start', label, minutes })}>
                <Play className="rg-icon-sm" aria-hidden="true" />
                Démarrer
              </button>
            </div>
            <div className="rg-timer-row">
              <label>
                Ou jusqu&apos;à
                <input type="time" value={time} onChange={(event) => setTime(event.target.value)} />
              </label>
              <button type="button" className="rg-btn" disabled={!time} onClick={() => act({ type: 'start-until', label, time })}>
                <Play className="rg-icon-sm" aria-hidden="true" />
                Démarrer
              </button>
            </div>
          </div>
        )}

        <h3 className="rg-label">À l&apos;écran</h3>
        <TimerTargets stages={stages} liveStageIds={stages.filter((stage) => stage.enabled).map((stage) => stage.id)} onAir={timer.onAir} onChange={(onAir) => set({ onAir })} />
        <p className="rg-hint">Ou un affichage automatique :</p>
        <div className="rg-segment rg-segment-sm" role="group" aria-label="Affichage du minuteur">
          {DISPLAYS.map((item) => (
            <button key={item.value} type="button" data-tip={item.hint} aria-pressed={display === item.value} onClick={() => set({ display: item.value })}>
              {item.label}
            </button>
          ))}
        </div>
        <p className="rg-hint">{DISPLAYS.find((item) => item.value === display)!.hint}.</p>
        {display === 'hidden' ? null : (
          <>
            {stages.map((stage) => (
              <div key={stage.id} className="rg-form-row">
                <span>{stage.name}</span>
                <Switch
                  checked={stageIds.includes(stage.id)}
                  label={`Minuteur sur ${stage.name}`}
                  onChange={(on) => set({ stageIds: on ? [...stageIds, stage.id] : stageIds.filter((id) => id !== stage.id) })}
                />
              </div>
            ))}
            <div className="rg-form-row">
              <span>Masquer à 00:00</span>
              <Switch checked={hideAtZero} label="Masquer le minuteur à zéro" onChange={(value) => set({ hideAtZero: value })} />
            </div>
          </>
        )}

        <h3 className="rg-label">Programme du culte</h3>
        {steps.length === 0 ? (
          <p className="rg-hint">Ajoutez les étapes du culte et leur durée : louange, prédication, annonces…</p>
        ) : (
          <ol className="rg-timer-steps">
            {steps.map((step, index) => (
              <li key={step.id} data-current={step.id === run?.stepId || undefined}>
                <button
                  type="button"
                  className="rg-btn rg-btn-icon rg-btn-quiet"
                  aria-label={`Démarrer ${step.label || `l'étape ${index + 1}`}`}
                  data-tip="Démarrer cette étape"
                  onClick={() => act({ type: 'start-step', stepId: step.id })}
                >
                  <Play className="rg-icon-sm" />
                </button>
                <input
                  key={`${step.id}-${step.label}`}
                  defaultValue={step.label}
                  maxLength={80}
                  placeholder={`Étape ${index + 1}`}
                  aria-label={`Nom de l'étape ${index + 1}`}
                  onBlur={(event) => {
                    if (event.target.value !== step.label) setStep(step.id, { label: event.target.value })
                  }}
                />
                <input
                  key={`${step.id}-${step.minutes}`}
                  type="number"
                  min={1}
                  max={MAX_TIMER_MINUTES}
                  defaultValue={step.minutes}
                  aria-label={`Minutes de l'étape ${index + 1}`}
                  onBlur={(event) => {
                    const value = clampMinutes(Number(event.target.value))
                    if (value !== step.minutes) setStep(step.id, { minutes: value })
                    else event.target.value = String(value)
                  }}
                />
                <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label={`Monter l'étape ${index + 1}`} disabled={index === 0} onClick={() => moveStep(index, -1)}>
                  <ArrowUp className="rg-icon-sm" />
                </button>
                <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label={`Descendre l'étape ${index + 1}`} disabled={index === steps.length - 1} onClick={() => moveStep(index, 1)}>
                  <ArrowDown className="rg-icon-sm" />
                </button>
                <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label={`Supprimer l'étape ${index + 1}`} onClick={() => set({ steps: steps.filter((item) => item.id !== step.id) })}>
                  <Trash2 className="rg-icon-sm" />
                </button>
              </li>
            ))}
          </ol>
        )}
        <div className="rg-timer-row">
          <button
            type="button"
            className="rg-btn"
            disabled={steps.length >= MAX_TIMER_STEPS}
            onClick={() => set({ steps: [...steps, { id: Math.random().toString(36).slice(2, 11), label: '', minutes: 10 }] })}
          >
            <Plus className="rg-icon-sm" aria-hidden="true" />
            Étape
          </button>
          <button type="button" className="rg-btn" disabled={stepIndex >= steps.length - 1} onClick={() => act({ type: 'next-step' })}>
            <SkipForward className="rg-icon-sm" aria-hidden="true" />
            {stepIndex < 0 ? 'Lancer le programme' : 'Étape suivante'}
          </button>
        </div>
        {end !== null ? (
          <p className="rg-hint">
            {stepIndex < 0 && !run ? 'Si vous commencez maintenant, fin' : 'Fin prévue'} à {HOUR.format(end)}
          </p>
        ) : null}
      </fieldset>
    </section>
  )
}
