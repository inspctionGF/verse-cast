import { useEffect, useState } from 'react'
import { FastForward, Play, Square } from 'lucide-react'
import type { AutoplayState } from '@verse-cast/shared'
import { fetchPreferences } from '../../lib/api'
import { SegmentField, SwitchField } from '../design/fields'

export type AutoplaySettings = Pick<AutoplayState, 'mode' | 'seconds' | 'loop'> & { restart: boolean }

interface AutoplayControlProps {
  autoplay: AutoplayState | null
  /** Le chant ouvert a un minutage LRC. */
  timed: boolean
  disabled: boolean
  onStart: (settings: AutoplaySettings) => void
  onStop: () => void
}

/** Fait avancer seul le chant ouvert. */
export function AutoplayControl({ autoplay, timed, disabled, onStart, onStop }: AutoplayControlProps) {
  const [open, setOpen] = useState(false)
  const [seconds, setSeconds] = useState(10)
  const [loop, setLoop] = useState(false)
  const [restart, setRestart] = useState(false)
  const [mode, setMode] = useState<AutoplayState['mode']>('timed')
  // Les réglages des Préférences servent de départ, sans effacer ceux qu'on vient de choisir ici.
  useEffect(() => {
    fetchPreferences().then(
      ({ preferences: { autoplay: defaults } }) => {
        setSeconds(defaults.seconds)
        setLoop(defaults.loop)
        setRestart(defaults.fromStart)
      },
      () => undefined,
    )
  }, [])
  const chosen = timed ? mode : 'interval'

  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent | KeyboardEvent) => {
      const outside = event instanceof KeyboardEvent ? event.key === 'Escape' : !(event.target instanceof Element && event.target.closest('.rg-autoplay'))
      if (!outside) return
      if (event instanceof KeyboardEvent) event.preventDefault()
      setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close, true)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close, true)
    }
  }, [open])

  if (autoplay) {
    return (
      <button type="button" className="rg-btn rg-autoplay-running" data-tip={`« ${autoplay.title} » avance seul. Cliquez pour arrêter.`} onClick={onStop}>
        <Square className="rg-icon-sm" aria-hidden="true" />
        Arrêter le défilement
        <Countdown autoplay={autoplay} />
      </button>
    )
  }

  return (
    <div className="rg-canvas-menu rg-autoplay">
      <button type="button" className="rg-btn" aria-expanded={open} disabled={disabled} onClick={() => setOpen(!open)}>
        <FastForward className="rg-icon-sm" aria-hidden="true" />
        Défilement
      </button>
      {open ? (
        <form
          className="rg-canvas-pop"
          onSubmit={(event) => {
            event.preventDefault()
            setOpen(false)
            onStart({ mode: chosen, seconds, loop, restart })
          }}
        >
          {timed ? (
            <SegmentField
              label="Rythme du défilement"
              value={mode}
              options={[
                { value: 'timed', label: 'Minutage du fichier' },
                { value: 'interval', label: 'Durée fixe' },
              ]}
              onChange={setMode}
            />
          ) : null}
          {chosen === 'interval' ? (
            <label className="rg-form-row">
              <span>Secondes par diapositive</span>
              <input type="number" min={1} max={600} value={seconds} onChange={(event) => setSeconds(Math.min(600, Math.max(1, Math.round(Number(event.target.value)) || 1)))} />
            </label>
          ) : null}
          <SwitchField label="Recommencer à la fin" checked={loop} onChange={setLoop} />
          <SwitchField label="Partir du début du chant" checked={restart} onChange={setRestart} />
          <button type="submit" className="rg-btn">
            <Play className="rg-icon-sm" aria-hidden="true" />
            Envoyer et faire défiler
          </button>
        </form>
      ) : null}
    </div>
  )
}

function Countdown({ autoplay }: { autoplay: AutoplayState }) {
  const [now, setNow] = useState(() => Date.now())
  const [offset, setOffset] = useState(0)
  useEffect(() => {
    setOffset(autoplay.serverNow - Date.now())
    setNow(Date.now())
    if (autoplay.nextAt === null) return
    const interval = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(interval)
  }, [autoplay])
  return <span className="rg-mono">{autoplay.nextAt === null ? 'en pause' : `${Math.max(0, Math.ceil((autoplay.nextAt - now - offset) / 1000))} s`}</span>
}
