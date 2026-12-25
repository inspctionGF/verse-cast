import { useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Monitor, WifiOff } from 'lucide-react'
import { DEFAULT_STAGE_ID, formatTimer, timerRemaining } from '@verse-cast/shared'
import { PreviewStage } from '../components/PreviewStage'
import { Combobox } from '../components/Combobox'
import { useDisplayState } from '../hooks/useDisplayState'
import { useServerNow } from '../hooks/useServerNow'

export function MonitorPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const stageId = searchParams.get('stage') ?? DEFAULT_STAGE_ID
  const { state, connected, registry, timer, queue } = useDisplayState('monitor', { monitorStageId: stageId })
  const run = timer?.run ?? null
  const now = useServerNow(timer, Boolean(run?.endsAt))
  const remaining = run ? timerRemaining(run, now) : null
  const stageName = registry?.stages.find((stage) => stage.id === stageId)?.name ?? stageId
  // Le pasteur a son propre minuteur, avec le dépassement : celui du public ferait doublon.
  const screen = useMemo(() => ({ ...state, timer: undefined }), [state])
  // Dans un chant, la suite des paroles ; après la dernière diapositive, l'élément suivant du déroulé.
  const upcoming = state.verses[0]?.song?.next ?? queue[0]?.reference ?? null
  const isBlack = state.mode === 'black'
  const hasVerse = state.mode === 'verse' && state.verses.length > 0
  const statusTone = !connected ? 'offline' : hasVerse ? 'live' : isBlack ? 'black' : 'idle'
  const statusLabel = !connected
    ? 'Connexion perdue'
    : hasVerse
      ? 'En direct'
      : isBlack
        ? 'Écran noir'
        : 'En attente'
  const statusHint = !connected
    ? 'Vérifiez le serveur VerseCast puis rechargez cette page.'
    : 'Activez le direct global puis envoyez un verset ou un chant.'
  const activeReference = hasVerse ? state.verses[0]?.reference : null
  const translationSummary = hasVerse
    ? [...new Set(state.verses.map((verse) => verse.translationCode).filter(Boolean))].join(' + ')
    : null

  const stageOptions = useMemo(
    () =>
      (registry?.stages ?? []).map((stage) => ({
        value: stage.id,
        label: stage.name,
      })),
    [registry?.stages],
  )

  function handleStageChange(nextStageId: string) {
    const params = new URLSearchParams(searchParams)
    params.set('stage', nextStageId)
    navigate(`/monitor?${params.toString()}`, { replace: true })
  }

  return (
    <div className={`vc-pastor-monitor vc-pastor-monitor-${statusTone}`}>
      <div className="vc-pastor-meta" aria-label="État du moniteur pasteur">
        <span className="vc-pastor-meta-status">
          <span className="vc-pastor-meta-dot" aria-hidden="true" />
          {statusLabel}
        </span>

        {activeReference ? <span className="vc-pastor-meta-ref">{activeReference}</span> : null}
        {translationSummary ? (
          <span className="vc-pastor-meta-translation">{translationSummary}</span>
        ) : null}

        {stageOptions.length > 1 ? (
          <Combobox
            value={stageId}
            ariaLabel="Sortie suivie par le moniteur pasteur"
            options={stageOptions}
            onChange={handleStageChange}
            className="vc-pastor-meta-picker"
            fullWidth
          />
        ) : (
          <span className="vc-pastor-meta-stage">
            <Monitor className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            {stageName}
          </span>
        )}
      </div>

      {run && remaining !== null ? (
        <div className="vc-pastor-timer" role="timer" data-late={remaining <= -1000 || undefined}>
          <span>{run.endsAt === null ? 'En pause' : run.label}</span>
          <strong>{formatTimer(remaining)}</strong>
        </div>
      ) : null}

      {upcoming ? (
        <div className="vc-pastor-next">
          <span>Ensuite</span>
          <p>{upcoming}</p>
        </div>
      ) : null}

      <PreviewStage
        state={screen}
        shellClassName="vc-pastor-screen-shell"
        stageClassName="vc-pastor-screen-stage"
      />

      {!connected ? (
        <div className="vc-pastor-offline" role="status">
          <WifiOff className="h-9 w-9" strokeWidth={1.75} />
          <p>{statusLabel}</p>
          <p>{statusHint}</p>
        </div>
      ) : null}
    </div>
  )
}
