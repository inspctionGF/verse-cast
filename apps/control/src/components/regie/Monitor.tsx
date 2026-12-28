import { useMemo, type ReactNode } from 'react'
import { Eye, MonitorPlay } from 'lucide-react'
import { normalizeThemeConfig, type DisplayState } from '@verse-cast/shared'
import { PreviewStage } from '../PreviewStage'

interface MonitorProps {
  kind: 'preview' | 'program'
  /** `null` : rien à montrer, le message `empty` s'affiche. */
  state: DisplayState | null
  empty: string
  reference: string | null
  detail: string
  actions?: ReactNode
  safeArea?: boolean
  error?: string | null
}

export function Monitor({ kind, state, empty, reference, detail, actions, safeArea = false, error }: MonitorProps) {
  const isProgram = kind === 'program'
  const black = state?.mode === 'black'
  const media = Boolean(state?.media) && !black
  const tally = state?.mode === 'verse' || media
  const song = state?.mode === 'verse' ? state.verses[0] : undefined
  const step = song?.song?.step
  const Icon = isProgram ? MonitorPlay : Eye
  const stageState = useMemo(
    () => (state ? { ...state, theme: normalizeThemeConfig(state.theme) } : null),
    [state],
  )

  return (
    <section
      className={`rg-monitor rg-monitor-${kind}`}
      data-tally={tally || undefined}
      data-tour={kind}
      aria-label={isProgram ? 'Programme' : 'Aperçu'}
    >
      <header className="rg-monitor-head">
        <span className="rg-tally">
          {isProgram && tally ? <span className="rg-air-dot" aria-hidden="true" /> : <Icon className="rg-icon-sm" aria-hidden="true" />}
          {isProgram ? 'Programme' : 'Aperçu'}
          {isProgram && tally ? <span className="rg-tally-note">à l&apos;antenne</span> : null}
        </span>
        {actions}
      </header>
      <div className="rg-monitor-fit">
        <div className="rg-monitor-screen">
          {stageState && !black ? <PreviewStage state={stageState} tracking={kind} /> : null}
          {black ? <p className="rg-monitor-black">Écran noir</p> : null}
          {!black && !tally && !state?.welcome && (!state?.timer || state.timer.mode === 'corner') && (!state?.theme.canvas || state.off || error) ? <p className="rg-monitor-empty">{error ?? empty}</p> : null}
          {safeArea ? <span className="rg-safe-area" aria-hidden="true" /> : null}
        </div>
      </div>
      <footer className="rg-monitor-foot">
        <span className="rg-ref">{reference ?? '—'}</span>
        {song && step ? (
          <span className="rg-monitor-step">
            {step.count > 1 ? `Lignes ${step.line + 1} à ${step.line + step.count}` : `Ligne ${step.line + 1}`} sur {song.text.split('\n').length}
          </span>
        ) : null}
        <span>{detail}</span>
      </footer>
    </section>
  )
}
