import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, Bold, ClipboardPaste, Download, FolderOpen, Italic, Pause, Play, Plus, SkipForward, Square, Trash2, Underline, Zap } from 'lucide-react'
import {
  createTimerSettings,
  DEFAULT_THEME,
  DEFAULT_TIMER_LABEL,
  estimateTimerEnd,
  FONT_PRESET_OPTIONS,
  MAX_TIMER_MINUTES,
  MAX_TIMER_STEPS,
  parseTimerProgram,
  readTimer,
  readTimerProgram,
  stageRole,
  timerRemaining,
  writeTimerProgram,
  type DisplayState,
  type StageConfig,
  type TimerAction,
  type TimerAnimation,
  type TimerDisplay,
  type TimerFlash,
  type TimerFormat,
  type TimerLook,
  type TimerSettings,
  type TimerState,
  type TimerStep,
} from '@verse-cast/shared'
import { Combobox } from '../components/Combobox'
import { ColorField, Section, SegmentField, SliderField, SwitchField } from '../components/design/fields'
import { FontField } from '../components/design/FontField'
import { DesktopTitleBar } from '../components/DesktopTitleBar'
import { useDialogs } from '../components/dialogs/DialogsProvider'
import { PreviewStage } from '../components/PreviewStage'
import { TimerTargets } from '../components/regie/TimerTargets'
import { TransportBar } from '../components/regie/TransportBar'
import { Toast } from '../components/Toast'
import { useDisplayState } from '../hooks/useDisplayState'
import { useQueuedSave } from '../hooks/useQueuedSave'
import { useServerNow } from '../hooks/useServerNow'
import { useStableCallback } from '../hooks/useStableCallback'
import { useIntegratedTitleBar } from '../hooks/useVerseCastDesktop'
import { runTimer, toggleBlackMode, updateTimer } from '../lib/api'

type Mode = 'down' | 'until' | 'up'
type Notify = (message: string, tone?: 'success' | 'error' | 'info') => void

const PRESETS = [1, 3, 5, 10, 15, 30]
const HOUR = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
const MINUTE = 60_000
const clampMinutes = (value: number) => Math.min(MAX_TIMER_MINUTES, Math.max(1, Math.round(value) || 1))
const duration = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`)
const newStep = (step: Omit<TimerStep, 'id'>): TimerStep => ({ ...step, id: Math.random().toString(36).slice(2, 11) })

export function TimerPage() {
  const integratedTitleBar = useIntegratedTitleBar()
  const { state, connected, registry, timer } = useDisplayState('control')
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' | 'info' } | null>(null)
  const toastTimer = useRef<number>(undefined)
  const notify = useCallback<Notify>((message, tone = 'info') => {
    window.clearTimeout(toastTimer.current)
    setToast({ message, tone })
    toastTimer.current = window.setTimeout(() => setToast(null), 3500)
  }, [])
  const black = state.mode === 'black' || Boolean(state.publicBlack)

  return (
    <div className={`rg-app${integratedTitleBar ? ' rg-app-with-titlebar' : ''}`}>
      {integratedTitleBar ? <DesktopTitleBar /> : null}
      <TransportBar space="minuteur" black={black} onToggleBlack={() => void toggleBlackMode().catch(() => notify('Écran noir indisponible.', 'error'))}>
        <span className="rg-label">Minuteur du culte</span>
      </TransportBar>
      {timer ? (
        <TimerDesk timer={timer} stages={registry?.stages ?? []} liveStageIds={registry?.stages.filter((stage) => stage.enabled && registry.liveStageIds.includes(stage.id)).map((stage) => stage.id) ?? []} connected={connected} notify={notify} />
      ) : (
        <p className="rg-empty">Connexion au serveur…</p>
      )}
      {toast ? <Toast message={toast.message} tone={toast.tone} /> : null}
    </div>
  )
}

interface TimerDeskProps {
  timer: TimerState
  stages: StageConfig[]
  liveStageIds: string[]
  connected: boolean
  notify: Notify
}

function TimerDesk({ timer, stages, liveStageIds, connected, notify }: TimerDeskProps) {
  const fail = useCallback((error: unknown) => notify(error instanceof Error ? error.message : 'Minuteur indisponible.', 'error'), [notify])
  const { local, change } = useQueuedSave<TimerSettings>(updateTimer, fail)
  const settings: TimerSettings = { ...createTimerSettings(), ...timer, ...local }
  const { look, steps } = settings
  const { run } = timer
  const now = useServerNow(timer)
  const [tab, setTab] = useState<'manual' | 'program'>('manual')
  const [mode, setMode] = useState<Mode>('down')
  const [label, setLabel] = useState(DEFAULT_TIMER_LABEL)
  const [minutes, setMinutes] = useState(5)
  const [time, setTime] = useState('')
  const stepIndex = steps.findIndex((step) => step.id === run?.stepId)

  const act = (action: TimerAction) => void runTimer(action).catch(fail)
  const setLook = (patch: Partial<TimerLook>) => change({ look: { ...look, ...patch } })

  const start = () => {
    if (tab === 'program') act({ type: 'next-step' })
    else if (mode === 'up') act({ type: 'start-up', label })
    else if (mode === 'until') act({ type: 'start-until', label, time })
    else act({ type: 'start', label, minutes })
  }
  const canStart = tab === 'program' ? steps.length > 0 : mode !== 'until' || Boolean(time)
  const main = !run ? start : () => act({ type: run.endsAt === null ? 'resume' : 'pause' })

  const handleKeyDown = useStableCallback((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return
    if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, button, a, [role="listbox"]')) return
    const key = event.key.toLowerCase()
    const action = key === ' ' && (run || canStart) ? main : key === 'b' ? () => void toggleBlackMode().catch(fail) : key === 'n' && stepIndex < steps.length - 1 ? () => act({ type: 'next-step' }) : null
    if (!action) return
    event.preventDefault()
    action()
  })
  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  const preview = useMemo(
    (): DisplayState => ({
      mode: 'empty',
      layout: 'single',
      verses: [],
      theme: DEFAULT_THEME,
      timer: {
        mode: 'board',
        run: timer.run,
        look,
        next: stepIndex >= 0 ? steps[stepIndex + 1]?.label || undefined : undefined,
        flashAt: timer.flashAt,
        hideAtZero: false,
        serverNow: timer.serverNow + 0,
      },
    }),
    // `look` change d'identité à chaque rendu : sa forme écrite dit s'il a vraiment changé.
    [timer, JSON.stringify(look), stepIndex, steps],
  )
  const reading = run ? readTimer(run, now, { ...look, overrun: true }) : null

  return (
    <main className="rg-chrono">
      <h1 className="sr-only">Minuteur du culte</h1>
      <section className="rg-panel" data-tour="timer-setup" aria-label="Démarrage et programme">
        <div className="rg-chrono-tabs">
          <SegmentField
            label="Façon de piloter"
            value={tab}
            options={[
              { value: 'manual', label: 'Manuel' },
              { value: 'program', label: `Programme${steps.length > 0 ? ` (${steps.length})` : ''}` },
            ]}
            onChange={setTab}
          />
        </div>
        <div className="rg-inspector-body vc-scroll">
          {tab === 'manual' ? (
            <>
              <Section title="Minuteur" open>
                <SegmentField
                  label="Type de minuteur"
                  value={mode}
                  options={[
                    { value: 'down', label: 'Durée' },
                    { value: 'until', label: 'Jusqu’à' },
                    { value: 'up', label: 'Chronomètre' },
                  ]}
                  onChange={setMode}
                />
                {mode === 'down' ? (
                  <>
                    <label className="rg-form-row">
                      <span>Minutes</span>
                      <input type="number" min={1} max={MAX_TIMER_MINUTES} value={minutes} onChange={(event) => setMinutes(clampMinutes(Number(event.target.value)))} />
                    </label>
                    <div className="rg-chrono-presets" role="group" aria-label="Durées courantes">
                      {PRESETS.map((preset) => (
                        <button key={preset} type="button" className="rg-btn" aria-pressed={minutes === preset} onClick={() => setMinutes(preset)}>
                          {preset} min
                        </button>
                      ))}
                    </div>
                  </>
                ) : mode === 'until' ? (
                  <label className="rg-form-row">
                    <span>Heure de fin</span>
                    <input type="time" value={time} onChange={(event) => setTime(event.target.value)} />
                  </label>
                ) : (
                  <p className="rg-hint">Compte le temps depuis zéro.</p>
                )}
                <label className="rg-form-row">
                  <span>Texte affiché</span>
                  <input type="text" maxLength={80} value={label} onChange={(event) => setLabel(event.target.value)} />
                </label>
              </Section>
              <Section title="Alertes" open>
                <SliderField label="Avertir à" value={look.warnAt} min={0} max={600} step={10} unit="s" onChange={(warnAt) => setLook({ warnAt })} />
                <SliderField label="Critique à" value={look.criticalAt} min={0} max={300} step={5} unit="s" onChange={(criticalAt) => setLook({ criticalAt })} />
                <ColorField label="Couleur d'avertissement" value={look.warnColor} onChange={(warnColor) => setLook({ warnColor })} />
                <ColorField label="Couleur critique" value={look.criticalColor} onChange={(criticalColor) => setLook({ criticalColor })} />
                <div className="rg-form-row">
                  <span>Clignoter</span>
                  <Combobox
                    fullWidth
                    ariaLabel="Quand le minuteur clignote"
                    value={look.flash}
                    options={[
                      { value: 'never', label: 'Jamais' },
                      { value: 'critical', label: 'Dès l’alerte critique' },
                      { value: 'over', label: 'Une fois le temps écoulé' },
                    ]}
                    onChange={(flash) => setLook({ flash: flash as TimerFlash })}
                  />
                </div>
              </Section>
              <Section title="Comportement" open>
                <SwitchField label="Continuer après zéro" checked={look.overrun} onChange={(overrun) => setLook({ overrun })} />
                <SwitchField label="Montrer l’heure pendant une pause" checked={look.clockOnPause} onChange={(clockOnPause) => setLook({ clockOnPause })} />
              </Section>
            </>
          ) : (
            <Program settings={settings} timer={timer} now={now} stepIndex={stepIndex} onChange={change} act={act} notify={notify} />
          )}
        </div>
      </section>

      <section className="rg-panel rg-chrono-stage" aria-label="Aperçu et commandes">
        <header className="rg-panel-head">
          <h2 className="rg-label">Écran Horloge</h2>
          <span className="rg-count">{!run ? 'Arrêté' : run.endsAt === null ? 'En pause' : reading?.phase === 'over' ? 'Temps dépassé' : 'En marche'}</span>
          <span className="rg-spacer" />
          {reading ? (
            <span className="rg-mono" data-late={reading.phase === 'over' || undefined}>
              {reading.text}
            </span>
          ) : null}
        </header>
        <div className="rg-chrono-screen">
          <div>
            <PreviewStage state={preview} />
          </div>
        </div>
        <TimerTargets stages={stages} liveStageIds={liveStageIds} onAir={settings.onAir} onChange={(onAir) => change({ onAir })} />
        <div className="rg-chrono-controls">
          <button type="button" className="rg-btn rg-chrono-main" disabled={!connected || (!run && !canStart)} onClick={main}>
            {run && run.endsAt !== null ? <Pause className="rg-icon" aria-hidden="true" /> : <Play className="rg-icon" aria-hidden="true" />}
            {!run ? 'Démarrer' : run.endsAt === null ? 'Reprendre' : 'Pause'}
          </button>
          <button type="button" className="rg-btn rg-btn-danger" disabled={!connected || !run} onClick={() => act({ type: 'stop' })}>
            <Square className="rg-icon-sm" aria-hidden="true" />
            Arrêter
          </button>
          {([-1, 1, 5] as const).map((delta) => (
            <button key={delta} type="button" className="rg-btn" disabled={!connected || !run} onClick={() => act({ type: 'adjust', minutes: delta })}>
              {delta > 0 ? '+' : '−'}
              {Math.abs(delta)} min
            </button>
          ))}
          <button type="button" className="rg-btn" disabled={!connected || steps.length === 0 || stepIndex >= steps.length - 1} data-tip="Étape suivante du programme (N)" onClick={() => act({ type: 'next-step' })}>
            <SkipForward className="rg-icon-sm" aria-hidden="true" />
            Étape
          </button>
          <button type="button" className="rg-btn rg-chrono-flash" disabled={!connected} data-tip="Fait clignoter les écrans du minuteur pendant 3 secondes" onClick={() => act({ type: 'flash' })}>
            <Zap className="rg-icon-sm" aria-hidden="true" />
            Attirer l’attention
          </button>
        </div>
      </section>

      <Appearance settings={settings} stages={stages} onChange={change} setLook={setLook} />
    </main>
  )
}

interface ProgramProps {
  settings: TimerSettings
  timer: TimerState
  now: number
  stepIndex: number
  onChange: (patch: Partial<TimerSettings>) => void
  act: (action: TimerAction) => void
  notify: Notify
}

function Program({ settings, timer, now, stepIndex, onChange, act, notify }: ProgramProps) {
  const { confirm } = useDialogs()
  const { steps, autoNext, idealEnd } = settings
  const [pasted, setPasted] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const end = estimateTimerEnd({ run: timer.run, steps }, now)
  const setStep = (id: string, patch: Partial<TimerStep>) => onChange({ steps: steps.map((step) => (step.id === id ? { ...step, ...patch } : step)) })
  const move = (index: number, offset: 1 | -1) => {
    const next = [...steps]
    next.splice(index + offset, 0, ...next.splice(index, 1))
    onChange({ steps: next })
  }

  // Heures prévues : l'étape en cours finit quand son minuteur finit, les suivantes s'enchaînent.
  let cursor = now + (timer.run && stepIndex >= 0 ? Math.max(0, timerRemaining(timer.run, now)) : 0)
  const starts = steps.map((step, index) => {
    if (index <= stepIndex) return null
    const at = cursor
    cursor += step.minutes * MINUTE
    return at
  })

  const drift = (() => {
    if (end === null || !idealEnd) return null
    const [hours, minutes] = idealEnd.split(':').map(Number)
    const ideal = new Date(now).setHours(hours!, minutes!, 0, 0)
    return Math.round((end - ideal) / MINUTE)
  })()

  const replaceSteps = async (found: Array<Omit<TimerStep, 'id'>>, rest: Partial<TimerSettings> = {}) => {
    const parsed = found.slice(0, MAX_TIMER_STEPS)
    if (steps.length > 0 && !(await confirm({ title: 'Remplacer le programme ?', message: `Les ${steps.length} étapes actuelles laisseront place à ${parsed.length} étape${parsed.length > 1 ? 's' : ''}.`, confirmLabel: 'Remplacer', danger: true }))) return false
    onChange({ steps: parsed.map(newStep), ...rest })
    notify(`${parsed.length} étape${parsed.length > 1 ? 's' : ''} ajoutée${parsed.length > 1 ? 's' : ''}.`, 'success')
    return true
  }

  const importProgram = async () => {
    const parsed = parseTimerProgram(pasted)
    if (parsed.length === 0) notify('Aucune étape reconnue dans ce texte.', 'error')
    else if (await replaceSteps(parsed)) setPasted('')
  }

  const openFile = async (file: File) => {
    try {
      const { steps: found, ...rest } = readTimerProgram(await file.text())
      await replaceSteps(found, rest)
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Fichier illisible.', 'error')
    }
  }

  const exportFile = () => {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([writeTimerProgram({ steps, idealEnd, autoNext })], { type: 'application/json' }))
    link.download = 'programme-du-culte.json'
    link.click()
    URL.revokeObjectURL(link.href)
  }

  return (
    <>
      <Section title="Étapes du culte" open>
        {steps.length === 0 ? <p className="rg-hint">Ajoutez les étapes une à une, ou collez l’ordre du culte plus bas.</p> : null}
        <ol className="rg-chrono-steps">
          {steps.map((step, index) => (
            <li key={step.id} data-current={index === stepIndex || undefined}>
              <button type="button" className="rg-btn rg-btn-icon" data-tip="Démarrer cette étape" aria-label={`Démarrer ${step.label || `l'étape ${index + 1}`}`} onClick={() => act({ type: 'start-step', stepId: step.id })}>
                <Play className="rg-icon-sm" />
              </button>
              <input type="text" maxLength={80} placeholder={`Étape ${index + 1}`} aria-label={`Nom de l'étape ${index + 1}`} value={step.label} onChange={(event) => setStep(step.id, { label: event.target.value })} />
              <input type="number" min={1} max={MAX_TIMER_MINUTES} aria-label={`Minutes de l'étape ${index + 1}`} value={step.minutes} onChange={(event) => setStep(step.id, { minutes: clampMinutes(Number(event.target.value)) })} />
              <span>
                <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label={`Monter l'étape ${index + 1}`} disabled={index === 0} onClick={() => move(index, -1)}>
                  <ArrowUp className="rg-icon-sm" />
                </button>
                <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label={`Descendre l'étape ${index + 1}`} disabled={index === steps.length - 1} onClick={() => move(index, 1)}>
                  <ArrowDown className="rg-icon-sm" />
                </button>
                <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label={`Supprimer l'étape ${index + 1}`} onClick={() => onChange({ steps: steps.filter((item) => item.id !== step.id) })}>
                  <Trash2 className="rg-icon-sm" />
                </button>
              </span>
              <small>{index === stepIndex ? 'En cours' : starts[index] ? `Vers ${HOUR.format(starts[index]!)}` : 'Passée'}</small>
            </li>
          ))}
        </ol>
        <button type="button" className="rg-btn" disabled={steps.length >= MAX_TIMER_STEPS} onClick={() => onChange({ steps: [...steps, newStep({ label: '', minutes: 10 })] })}>
          <Plus className="rg-icon-sm" aria-hidden="true" />
          Ajouter une étape
        </button>
      </Section>
      <Section title="Fin du culte" open>
        <label className="rg-form-row">
          <span>Fin souhaitée</span>
          <input type="time" value={idealEnd ?? ''} onChange={(event) => onChange({ idealEnd: event.target.value || null })} />
        </label>
        {end !== null ? (
          <p className="rg-chrono-end">
            <span className="rg-hint">{timer.run ? 'Fin prévue' : 'Fin prévue en commençant maintenant'}</span>
            <strong>{HOUR.format(end)}</strong>
            {drift !== null ? <span data-late={drift > 0 || undefined}>{drift > 0 ? `${duration(drift)} de retard` : drift < 0 ? `${duration(-drift)} d’avance` : 'À l’heure'}</span> : null}
          </p>
        ) : null}
        <SwitchField label="Enchaîner les étapes seul" checked={autoNext} onChange={(value) => onChange({ autoNext: value })} />
      </Section>
      <Section title="Fichier" open>
        <div className="rg-design-row">
          <button type="button" className="rg-btn" disabled={steps.length === 0} onClick={exportFile}>
            <Download className="rg-icon-sm" aria-hidden="true" />
            Enregistrer
          </button>
          <button type="button" className="rg-btn" onClick={() => fileRef.current?.click()}>
            <FolderOpen className="rg-icon-sm" aria-hidden="true" />
            Ouvrir
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".json,.ldsch"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void openFile(file)
          }}
        />
      </Section>
      <Section title="Coller l’ordre du culte" open={steps.length === 0}>
        <textarea value={pasted} placeholder={'10:00 Accueil\n10:15 Louange\nPrédication – 35 min\nAnnonces : 5'} aria-label="Ordre du culte" onChange={(event) => setPasted(event.target.value)} />
        <button type="button" className="rg-btn" disabled={!pasted.trim()} onClick={() => void importProgram()}>
          <ClipboardPaste className="rg-icon-sm" aria-hidden="true" />
          Créer le programme
        </button>
      </Section>
    </>
  )
}

const fontTheme = (fontFamily: string) => ({
  ...DEFAULT_THEME,
  fontFamily,
  fontPreset: FONT_PRESET_OPTIONS.find((item) => item.family && item.family === fontFamily)?.id ?? ('custom' as const),
})

interface AppearanceProps {
  settings: TimerSettings
  stages: StageConfig[]
  onChange: (patch: Partial<TimerSettings>) => void
  setLook: (patch: Partial<TimerLook>) => void
}

function Appearance({ settings, stages, onChange, setLook }: AppearanceProps) {
  const { look, display, stageIds, hideAtZero } = settings
  const shown = stages.filter((stage) => stageRole(stage).id !== 'horloge')
  const toggle = (label: string, Icon: typeof Bold, pressed: boolean, run: () => void) => (
    <button type="button" data-tip={label} aria-label={label} aria-pressed={pressed} onClick={run}>
      <Icon className="rg-icon-sm" />
    </button>
  )
  return (
    <aside className="rg-panel" data-tour="timer-look" aria-label="Affichage du minuteur">
      <header className="rg-panel-head">
        <h2 className="rg-label">Affichage</h2>
      </header>
      <div className="rg-inspector-body vc-scroll">
        <Section title="Affichage automatique" open>
          <SegmentField<TimerDisplay>
            label="Affichage du minuteur"
            value={display}
            options={[
              { value: 'hidden', label: 'Masqué' },
              { value: 'full', label: 'Plein écran' },
              { value: 'corner', label: 'Coin' },
            ]}
            onChange={(value) => onChange({ display: value })}
          />
          {display === 'hidden' ? (
            <p className="rg-hint">Seuls l’Horloge, la régie et le moniteur du pasteur le montrent.</p>
          ) : (
            <>
              {shown.map((stage) => (
                <SwitchField key={stage.id} label={stage.name} checked={stageIds.includes(stage.id)} onChange={(on) => onChange({ stageIds: on ? [...stageIds, stage.id] : stageIds.filter((id) => id !== stage.id) })} />
              ))}
              <SwitchField label="Garder le style du thème" checked={look.followTheme} onChange={(followTheme) => setLook({ followTheme })} />
              <SwitchField label="Disparaître à zéro" checked={hideAtZero} onChange={(value) => onChange({ hideAtZero: value })} />
            </>
          )}
        </Section>
        <Section title="Couleurs" open>
          <ColorField label="Chiffres" value={look.color} onChange={(color) => setLook({ color })} />
          <ColorField label="Texte et barre" value={look.accent} onChange={(accent) => setLook({ accent })} />
          <ColorField label="Fond" value={look.background} onChange={(background) => setLook({ background })} />
        </Section>
        <Section title="Caractères" open>
          <span className="rg-hint">Police des chiffres</span>
          <FontField theme={fontTheme(look.timeFont)} onChange={({ fontFamily }) => setLook({ timeFont: fontFamily })} />
          <span className="rg-hint">Police du texte</span>
          <FontField theme={fontTheme(look.labelFont)} onChange={({ fontFamily }) => setLook({ labelFont: fontFamily })} />
          <SwitchField label="Chiffres au plus grand" checked={look.size === null} onChange={(auto) => setLook({ size: auto ? null : 320 })} />
          {look.size === null ? null : <SliderField label="Taille des chiffres" value={look.size} min={80} max={700} step={10} unit="px" onChange={(size) => setLook({ size })} />}
          <SliderField label="Taille du texte" value={look.labelScale} min={0.5} max={2} step={0.05} unit="%" onChange={(labelScale) => setLook({ labelScale })} />
          <div className="rg-design-row">
            <div className="rg-segment rg-segment-sm" role="group" aria-label="Alignement">
              {toggle('À gauche', AlignLeft, look.align === 'left', () => setLook({ align: 'left' }))}
              {toggle('Centré', AlignCenter, look.align === 'center', () => setLook({ align: 'center' }))}
              {toggle('À droite', AlignRight, look.align === 'right', () => setLook({ align: 'right' }))}
            </div>
            <div className="rg-segment rg-segment-sm" role="group" aria-label="Style des chiffres">
              {toggle('Gras', Bold, look.bold, () => setLook({ bold: !look.bold }))}
              {toggle('Italique', Italic, look.italic, () => setLook({ italic: !look.italic }))}
              {toggle('Souligné', Underline, look.underline, () => setLook({ underline: !look.underline }))}
            </div>
          </div>
        </Section>
        <Section title="Informations" open>
          <div className="rg-form-row">
            <span>Format</span>
            <Combobox
              fullWidth
              ariaLabel="Format du minuteur"
              value={look.format}
              options={[
                { value: 'auto', label: '05:00', description: 'puis 1:05:00' },
                { value: 'short', label: '5:00', description: 'puis 1:05:00' },
                { value: 'hours', label: '00:05:00', description: 'toujours les heures' },
              ]}
              onChange={(format) => setLook({ format: format as TimerFormat })}
            />
          </div>
          <SwitchField label="Barre de progression" checked={look.showProgress} onChange={(showProgress) => setLook({ showProgress })} />
          <SwitchField label="Nom du minuteur" checked={look.showLabel} onChange={(showLabel) => setLook({ showLabel })} />
          <SwitchField label="Étape suivante" checked={look.showNext} onChange={(showNext) => setLook({ showNext })} />
        </Section>
        <Section title="Heure" open>
          <SwitchField label="Heure sous le minuteur" checked={look.showClock} onChange={(showClock) => setLook({ showClock })} />
          <SwitchField label="Avec les secondes" checked={look.clockSeconds} onChange={(clockSeconds) => setLook({ clockSeconds })} />
          <SwitchField label="Sur 12 heures (AM/PM)" checked={look.clock12h} onChange={(clock12h) => setLook({ clock12h })} />
        </Section>
        <Section title="Passage de l’heure au minuteur">
          <SegmentField<TimerAnimation>
            label="Animation"
            value={look.animation}
            options={[
              { value: 'none', label: 'Aucune' },
              { value: 'fade', label: 'Fondu' },
              { value: 'slide', label: 'Glissé' },
              { value: 'zoom', label: 'Zoom' },
            ]}
            onChange={(animation) => setLook({ animation })}
          />
          <SliderField label="Durée" value={look.animationMs} min={0} max={1500} step={50} unit="ms" onChange={(animationMs) => setLook({ animationMs })} />
        </Section>
      </div>
    </aside>
  )
}
