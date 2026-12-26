import { useEffect, useMemo, useRef, useState } from 'react'
import { ExternalLink, MonitorPlay, Palette, X } from 'lucide-react'
import { stageRole, type StageConfig, type StageDisplayState } from '@verse-cast/shared'
import { useNdiState } from '../../hooks/useNdiState'
import { receptionOf, resolutionField, stageOutputUrl } from '../../lib/stage-outputs'
import { Combobox } from '../Combobox'
import { SegmentField } from '../design/fields'
import { sampleState } from '../design/samples'
import { PreviewStage } from '../PreviewStage'

type Source = 'live' | 'verse' | 'song'

const SOURCES = [
  { value: 'live', label: 'Réel' },
  { value: 'verse', label: 'Exemple verset' },
  { value: 'song', label: 'Exemple chant' },
] as const

interface OutputsPreviewProps {
  stages: StageConfig[]
  stageStates: Record<string, StageDisplayState>
  receivers: Record<string, number>
  liveStageIds: string[]
  onUpdateStage: (stageId: string, patch: Partial<StageConfig>) => void
  onCustomizeStage: (stageId: string) => void
  onClose: () => void
}

/** Toutes les sorties côte à côte, avec ce qui passe ou un exemple qui ne part jamais à l'antenne. */
export function OutputsPreview({ stages, stageStates, receivers, liveStageIds, onUpdateStage, onCustomizeStage, onClose }: OutputsPreviewProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const { ndiStates } = useNdiState()
  const [source, setSource] = useState<Source>('live')
  /** Sorties vues devant une fausse image de caméra. */
  const [mocked, setMocked] = useState<string[]>([])

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])

  return (
    <dialog ref={ref} className="rg-dialog rg-previews-dialog" aria-labelledby="rg-previews-title" onClose={onClose}>
      <header>
        <div>
          <h2 id="rg-previews-title">Aperçu des sorties</h2>
          <p className="rg-hint">Écrans publics, retour scène et horloge, même sans écran branché.</p>
        </div>
        <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label="Fermer" onClick={() => ref.current?.close()}>
          <X className="rg-icon" />
        </button>
      </header>
      <div className="rg-previews-bar">
        <MonitorPlay className="rg-icon" aria-hidden="true" />
        <strong>
          {liveStageIds.length} sortie{liveStageIds.length > 1 ? 's' : ''} active{liveStageIds.length > 1 ? 's' : ''} sur {stages.length}
        </strong>
        <span className="rg-spacer" />
        {source === 'live' ? null : <span className="rg-hint">Exemple visible ici seulement</span>}
        <SegmentField label="Contenu montré" value={source} options={SOURCES} onChange={setSource} />
      </div>
      <ul className="rg-previews vc-scroll">
        {stages.map((stage) => {
          const state = stageStates[stage.id]
          const reception = receptionOf(liveStageIds.includes(stage.id), receivers[stage.id] ?? 0, ndiStates[stage.id] ?? null)
          const resolution = resolutionField(stage)
          const mock = stage.output.transparent && mocked.includes(stage.id)
          return (
            <li key={stage.id}>
              <header>
                <h3>{stage.name}</h3>
                <span className="rg-count">{stageRole(stage).label}</span>
                <span className="rg-spacer" />
                <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" data-tip="Modifier dans Design" aria-label={`Modifier ${stage.name} dans Design`} onClick={() => onCustomizeStage(stage.id)}>
                  <Palette className="rg-icon-sm" />
                </button>
                <a className="rg-btn rg-btn-icon rg-btn-quiet" href={stageOutputUrl(stage)} target="_blank" rel="noreferrer" data-tip="Ouvrir la sortie" aria-label={`Ouvrir la sortie ${stage.name}`}>
                  <ExternalLink className="rg-icon-sm" />
                </a>
              </header>
              <div className="rg-previews-options">
                <span>Résolution</span>
                <Combobox value={resolution.value} options={resolution.options} ariaLabel={`Résolution de ${stage.name}`} onChange={(value) => onUpdateStage(stage.id, resolution.toOutput(value))} />
                {stage.output.transparent ? (
                  <label>
                    <input type="checkbox" checked={mock} onChange={() => setMocked(mock ? mocked.filter((id) => id !== stage.id) : [...mocked, stage.id])} />
                    Image de test
                  </label>
                ) : null}
              </div>
              <div className="rg-tile-screen rg-previews-screen" data-backdrop={mock || undefined}>
                {state ? <OutputPicture stage={stage} state={state} source={source} /> : null}
              </div>
              <small data-warning={!reception.ok || undefined}>{reception.label}</small>
            </li>
          )
        })}
      </ul>
      <footer>
        <button type="button" className="rg-btn" onClick={() => ref.current?.close()}>
          Fermer
        </button>
      </footer>
    </dialog>
  )
}

function OutputPicture({ stage, state, source }: { stage: StageConfig; state: StageDisplayState; source: Source }) {
  const role = stageRole(stage).id
  const shown = useMemo(() => {
    if (source === 'live' || role === 'horloge') return state
    const sample = sampleState(state.theme, source, 'short')
    return {
      ...sample,
      overlay: state.overlay,
      next: role === 'scene' ? 'Psaumes 23:1' : undefined,
      clock: { serverNow: Date.now(), run: { label: 'Louange', stepId: null, endsAt: null, pausedMs: 299_000 } },
    }
  }, [state, source, role])
  return <PreviewStage state={shown} />
}
