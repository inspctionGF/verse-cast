import { useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Radio, Users } from 'lucide-react'
import { DEFAULT_STAGE_ID } from '@verse-cast/shared'
import { VerseOverlay } from '../components/VerseOverlay'
import { Combobox } from '../components/Combobox'
import { useDisplayState } from '../hooks/useDisplayState'

export function MonitorPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const stageId = searchParams.get('stage') ?? DEFAULT_STAGE_ID
  const { state, connected, registry } = useDisplayState('monitor', { monitorStageId: stageId })
  const stageName =
    registry?.stages.find((stage) => stage.id === stageId)?.name ?? stageId
  const isBlack = state.mode === 'black'
  const hasVerse = state.mode === 'verse' && state.verses.length > 0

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
    <div className="fixed inset-0 flex flex-col bg-[var(--vc-bg)]">
      <header className="absolute left-0 top-0 z-10 flex w-full flex-wrap items-start justify-between gap-3 px-6 py-4 text-left">
        <div>
          <p className="text-sm font-medium text-[var(--vc-text-muted)]">
            VerseCast — Moniteur pasteur · {stageName}
          </p>
          <p className="text-xs text-[var(--vc-text-faint)]">
            {connected ? (
              hasVerse ? (
                <span className="text-[var(--vc-live)]">Verset en direct</span>
              ) : isBlack ? (
                <span className="text-[var(--vc-accent)]">Écran noir</span>
              ) : (
                'En attente du prochain verset — activez le Live global et affichez un verset'
              )
            ) : (
              <span className="text-[var(--vc-danger)]">Connexion perdue. Vérifiez le serveur.</span>
            )}
          </p>
        </div>

        {stageOptions.length > 1 ? (
          <label className="vc-monitor-stage-picker">
            <Users className="h-3.5 w-3.5 shrink-0 text-[var(--vc-accent)]" strokeWidth={2} />
            <span className="vc-monitor-stage-picker-label">Stage suivi</span>
            <Combobox
              value={stageId}
              ariaLabel="Stage suivi par le moniteur pasteur"
              options={stageOptions}
              onChange={handleStageChange}
            />
          </label>
        ) : null}
      </header>

      <main className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-6 md:p-10">
        <div className="monitor-stage">
          <VerseOverlay state={state} />
        </div>
      </main>

      {hasVerse ? (
        <footer className="absolute bottom-0 left-0 right-0 border-t border-[var(--vc-glass-border)] bg-[var(--vc-glass-bg-strong)] px-6 py-3 text-left">
          <p className="flex items-center gap-2 text-xs text-[var(--vc-text-muted)]">
            <Radio className="h-3.5 w-3.5 shrink-0 text-[var(--vc-live)]" strokeWidth={2} />
            Miroir de la sortie « {stageName} » — ce que voit l&apos;assemblée sur le grand écran.
          </p>
        </footer>
      ) : null}
    </div>
  )
}
