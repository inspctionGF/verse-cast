import { useMemo, useState } from 'react'
import { ExternalLink, Image, Palette } from 'lucide-react'
import { stageRole, type StageConfig, type StageDisplayState } from '@verse-cast/shared'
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

const RESOLUTIONS = [
  { value: '1280x720', label: '1280 × 720', description: 'HD' },
  { value: '1920x1080', label: '1920 × 1080', description: 'Full HD' },
  { value: '2560x1440', label: '2560 × 1440', description: 'QHD' },
  { value: '3840x2160', label: '3840 × 2160', description: '4K' },
  { value: '1024x768', label: '1024 × 768', description: 'Projecteur 4:3' },
]

interface OutputsPreviewProps {
  stages: StageConfig[]
  stageStates: Record<string, StageDisplayState>
  receptionOf: (stage: StageConfig) => { ok: boolean; label: string }
  outputUrl: (stage: StageConfig) => string
  onUpdateStage: (stageId: string, patch: Partial<StageConfig>) => void
  onCustomizeStage: (stageId: string) => void
}

/** Toutes les sorties côte à côte, avec ce qui passe ou un exemple qui ne part jamais à l'antenne. */
export function OutputsPreview({ stages, stageStates, receptionOf, outputUrl, onUpdateStage, onCustomizeStage }: OutputsPreviewProps) {
  const [source, setSource] = useState<Source>('live')
  const [backdrop, setBackdrop] = useState(false)

  return (
    <>
      <div className="rg-previews-bar">
        <SegmentField label="Contenu montré" value={source} options={SOURCES} onChange={setSource} />
        <button type="button" className="rg-btn" aria-pressed={backdrop} title="Place une fausse image de caméra derrière les sorties transparentes" onClick={() => setBackdrop(!backdrop)}>
          <Image className="rg-icon-sm" aria-hidden="true" />
          Image de test
        </button>
        {source === 'live' ? null : <span className="rg-hint">Exemple visible ici seulement.</span>}
      </div>
      <ul className="rg-previews">
        {stages.map((stage) => {
          const state = stageStates[stage.id]
          const reception = receptionOf(stage)
          const resolution = `${stage.output.width}x${stage.output.height}`
          const options = RESOLUTIONS.some((item) => item.value === resolution)
            ? RESOLUTIONS
            : [{ value: resolution, label: resolution.replace('x', ' × '), description: 'Actuelle' }, ...RESOLUTIONS]
          return (
            <li key={stage.id} className="rg-panel">
              <header className="rg-panel-head">
                <h2 className="rg-label">{stage.name}</h2>
                <span className="rg-count">{stageRole(stage).label}</span>
                <span className="rg-spacer" />
                <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" title="Modifier dans Design" aria-label={`Modifier ${stage.name} dans Design`} onClick={() => onCustomizeStage(stage.id)}>
                  <Palette className="rg-icon-sm" />
                </button>
                <a className="rg-btn rg-btn-icon rg-btn-quiet" href={outputUrl(stage)} target="_blank" rel="noreferrer" title="Ouvrir la sortie" aria-label={`Ouvrir la sortie ${stage.name}`}>
                  <ExternalLink className="rg-icon-sm" />
                </a>
              </header>
              <div className="rg-tile-screen rg-previews-screen" data-backdrop={(backdrop && stage.output.transparent) || undefined}>
                {state ? <OutputPicture stage={stage} state={state} source={source} /> : null}
              </div>
              <footer className="rg-previews-foot">
                <small data-warning={!reception.ok || undefined}>{reception.label}</small>
                <Combobox
                  value={resolution}
                  options={options}
                  ariaLabel={`Résolution de ${stage.name}`}
                  onChange={(value) => {
                    const [width, height] = value.split('x').map(Number)
                    onUpdateStage(stage.id, { output: { ...stage.output, width: width!, height: height! } })
                  }}
                />
              </footer>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function OutputPicture({ stage, state, source }: { stage: StageConfig; state: StageDisplayState; source: Source }) {
  const role = stageRole(stage).id
  const shown = useMemo(() => {
    if (source === 'live') return state
    const sample = sampleState(state.theme, source, role === 'horloge' ? 'empty' : 'short')
    return {
      ...sample,
      next: role === 'scene' ? 'Psaumes 23:1' : undefined,
      clock: { serverNow: Date.now(), run: { label: 'Louange', stepId: null, endsAt: null, pausedMs: 299_000 } },
    }
  }, [state, source, role])
  return <PreviewStage state={shown} />
}
