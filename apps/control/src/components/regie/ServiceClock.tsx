import { useEffect, useState } from 'react'
import { Clock, Timer, TimerReset } from 'lucide-react'
import { useSessionState } from '../../hooks/useSessionState'
import { Tooltip } from '../Tooltip'

const CLOCK_FORMAT = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

function formatElapsed(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':')
}

export function ServiceClock() {
  const [now, setNow] = useState(() => Date.now())
  const [startedAt, setStartedAt] = useSessionState<number | null>('service-start', null)

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const label = startedAt ? 'Arrêter le chronomètre du culte' : 'Démarrer le chronomètre du culte'
  const Icon = startedAt ? TimerReset : Timer

  return (
    <div className="rg-clock">
      <Clock className="rg-icon" aria-hidden="true" />
      <time>{CLOCK_FORMAT.format(now)}</time>
      <Tooltip label={label}>
        <button
          type="button"
          className="rg-btn rg-btn-quiet"
          aria-label={label}
          aria-pressed={startedAt !== null}
          onClick={() => {
            setNow(Date.now())
            setStartedAt(startedAt ? null : Date.now())
          }}
        >
          <Icon className="rg-icon" />
          {startedAt ? <span className="rg-mono">{formatElapsed(now - startedAt)}</span> : null}
        </button>
      </Tooltip>
    </div>
  )
}
