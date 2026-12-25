import { useState } from 'react'
import { Copy, ExternalLink, MonitorPlay, Palette, Plus, Trash2 } from 'lucide-react'
import {
  buildStageOutputUrl,
  MAX_STAGES,
  verseCastRendererUrl,
  type StageConfig,
  type StageDisplayState,
  type ThemePreset,
} from '@verse-cast/shared'
import { useDesktopDisplays } from '../../hooks/useDesktopDisplays'
import { useNdiState } from '../../hooks/useNdiState'
import { Combobox } from '../Combobox'
import { ndiStatusLabel, ndiStatusTitle } from '../NdiStatusBadge'
import { PreviewStage } from '../PreviewStage'
import { Switch } from './Switch'

interface OutputsMatrixProps {
  stages: StageConfig[]
  stageStates: Record<string, StageDisplayState>
  liveStageIds: string[]
  themePresets: ThemePreset[]
  translations: Array<{ code: string; name: string }>
  onToggleLive: (stageId: string, enabled: boolean) => void
  onUpdateStage: (stageId: string, patch: Partial<StageConfig>) => void
  onCreateStage: (name: string) => void
  onDeleteStage: (stageId: string) => void
  onCustomizeStage: (stageId: string) => void
  onOpenProjection: (stageId: string) => void
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void
}

function outputUrl(stage: StageConfig): string {
  const base = import.meta.env.DEV
    ? verseCastRendererUrl(window.location.hostname)
    : `${window.location.origin}/output/`
  return buildStageOutputUrl(base, stage.id, stage.output.transparent)
}

function StageName({ name, onSave }: { name: string; onSave: (name: string) => void }) {
  return (
    <input
      key={name}
      type="text"
      className="rg-inline-input"
      defaultValue={name}
      aria-label={`Nom de la sortie ${name}`}
      onBlur={(event) => {
        const next = event.target.value.trim()
        if (next && next !== name) onSave(next)
        else event.target.value = name
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.currentTarget.value = name
        if (event.key === 'Enter' || event.key === 'Escape') {
          event.preventDefault()
          event.currentTarget.blur()
        }
      }}
    />
  )
}

export function OutputsMatrix({
  stages,
  stageStates,
  liveStageIds,
  themePresets,
  translations,
  onToggleLive,
  onUpdateStage,
  onCreateStage,
  onDeleteStage,
  onCustomizeStage,
  onOpenProjection,
  notify,
}: OutputsMatrixProps) {
  const { isDesktop, displays } = useDesktopDisplays()
  const { ndiStates } = useNdiState()
  const [newName, setNewName] = useState('')
  const full = stages.length >= MAX_STAGES

  const themeOptions = themePresets.map((preset) => ({ value: preset.id, label: preset.name }))
  const translationOptions = [
    { value: '', label: "Celle de l'opérateur" },
    ...translations.map((item) => ({ value: item.code, label: item.code, description: item.name })),
  ]

  async function copyLink(stage: StageConfig) {
    try {
      await navigator.clipboard.writeText(outputUrl(stage))
      notify(`Lien de ${stage.name} copié.`, 'success')
    } catch {
      notify('Copie impossible. Ouvrez la sortie et copiez son adresse.', 'error')
    }
  }

  return (
    <main className="rg-outputs vc-scroll">
      <div className="rg-panel">
        <header className="rg-panel-head">
          <MonitorPlay className="rg-icon-sm" aria-hidden="true" />
          <h1 className="rg-label">Routage des sorties</h1>
          <span className="rg-count">
            {stages.length} / {MAX_STAGES}
          </span>
        </header>
        <div className="rg-matrix-scroll">
          <table className="rg-matrix">
            <thead>
              <tr>
                <th scope="col">Sortie</th>
                <th scope="col">Diffusion</th>
                <th scope="col">Thème</th>
                <th scope="col">Traduction</th>
                <th scope="col">Transparent</th>
                <th scope="col">NDI</th>
                {isDesktop ? <th scope="col">Écran</th> : null}
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {stages.map((stage) => {
                const live = stage.enabled && liveStageIds.includes(stage.id)
                const state = stageStates[stage.id]
                const ndi = ndiStates[stage.id] ?? null
                const display = displays.find((item) => item.id === stage.electron?.displayId)
                return (
                  <tr key={stage.id}>
                    <th scope="row">
                      <div className="rg-matrix-name">
                        <span className="rg-tile" data-live={live || undefined} data-tally={(live && state?.mode === 'verse') || undefined}>
                          <span className="rg-tile-screen">{state ? <PreviewStage state={state} /> : null}</span>
                        </span>
                        <StageName name={stage.name} onSave={(name) => onUpdateStage(stage.id, { name })} />
                      </div>
                    </th>
                    <td>
                      <Switch
                        tone="program"
                        checked={live}
                        label={`Diffuser sur ${stage.name}`}
                        onChange={(enabled) => onToggleLive(stage.id, enabled)}
                      />
                    </td>
                    <td>
                      <Combobox
                        fullWidth
                        value={stage.themeId}
                        options={themeOptions}
                        ariaLabel={`Thème de ${stage.name}`}
                        onChange={(themeId) => onUpdateStage(stage.id, { themeId })}
                      />
                    </td>
                    <td>
                      <Combobox
                        fullWidth
                        value={stage.contentOverride?.translation ?? ''}
                        options={translationOptions}
                        ariaLabel={`Traduction de ${stage.name}`}
                        onChange={(value) =>
                          onUpdateStage(stage.id, {
                            contentOverride: { ...stage.contentOverride, translation: value || null },
                          })
                        }
                      />
                    </td>
                    <td>
                      <Switch
                        checked={stage.output.transparent}
                        label={`Fond transparent pour ${stage.name}`}
                        onChange={(transparent) =>
                          onUpdateStage(stage.id, { output: { ...stage.output, transparent } })
                        }
                      />
                    </td>
                    <td>
                      <div className="rg-matrix-ndi">
                        <Switch
                          checked={stage.ndi.enabled}
                          label={`Source NDI pour ${stage.name}`}
                          onChange={(enabled) => onUpdateStage(stage.id, { ndi: { ...stage.ndi, enabled } })}
                        />
                        <span title={ndiStatusTitle(ndi)}>
                          <span className="rg-mono">{stage.ndi.sourceName}</span>
                          <small>{stage.ndi.enabled ? ndiStatusLabel(ndi) : 'Désactivée'}</small>
                        </span>
                      </div>
                    </td>
                    {isDesktop ? (
                      <td>
                        <button type="button" className="rg-btn" onClick={() => onOpenProjection(stage.id)}>
                          <MonitorPlay className="rg-icon-sm" aria-hidden="true" />
                          {display?.label ?? 'Choisir'}
                        </button>
                      </td>
                    ) : null}
                    <td>
                      <div className="rg-matrix-actions">
                        <button
                          type="button"
                          className="rg-btn rg-btn-icon"
                          title="Copier le lien pour OBS"
                          aria-label={`Copier le lien OBS de ${stage.name}`}
                          onClick={() => void copyLink(stage)}
                        >
                          <Copy className="rg-icon-sm" />
                        </button>
                        <a
                          className="rg-btn rg-btn-icon"
                          href={outputUrl(stage)}
                          target="_blank"
                          rel="noreferrer"
                          title="Ouvrir la sortie"
                          aria-label={`Ouvrir la sortie ${stage.name}`}
                        >
                          <ExternalLink className="rg-icon-sm" />
                        </a>
                        <button
                          type="button"
                          className="rg-btn rg-btn-icon"
                          title="Modifier dans Design"
                          aria-label={`Modifier ${stage.name} dans Design`}
                          onClick={() => onCustomizeStage(stage.id)}
                        >
                          <Palette className="rg-icon-sm" />
                        </button>
                        <button
                          type="button"
                          className="rg-btn rg-btn-icon"
                          title="Supprimer la sortie"
                          aria-label={`Supprimer ${stage.name}`}
                          disabled={stages.length <= 1}
                          onClick={() => {
                            if (window.confirm(`Supprimer la sortie « ${stage.name} » et ses réglages ?`)) {
                              onDeleteStage(stage.id)
                            }
                          }}
                        >
                          <Trash2 className="rg-icon-sm" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <form
          className="rg-matrix-add"
          onSubmit={(event) => {
            event.preventDefault()
            const name = newName.trim()
            if (!name) return
            onCreateStage(name)
            setNewName('')
          }}
        >
          <div className="rg-field">
            <input
              type="text"
              value={newName}
              disabled={full}
              placeholder={full ? `Maximum ${MAX_STAGES} sorties` : 'Nom de la nouvelle sortie'}
              aria-label="Nom de la nouvelle sortie"
              onChange={(event) => setNewName(event.target.value)}
            />
          </div>
          <button type="submit" className="rg-btn" disabled={full || !newName.trim()}>
            <Plus className="rg-icon-sm" aria-hidden="true" />
            Ajouter une sortie
          </button>
        </form>
      </div>
    </main>
  )
}
