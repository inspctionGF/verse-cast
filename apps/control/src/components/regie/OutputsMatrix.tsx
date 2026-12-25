import { useEffect, useState } from 'react'
import { Copy, ExternalLink, MonitorPlay, Palette, Plus, RefreshCw, Trash2 } from 'lucide-react'
import {
  buildStageOutputUrl,
  MAX_STAGES,
  STAGE_ROLES,
  stageRole,
  verseCastRendererUrl,
  type NdiRuntimeState,
  type StageConfig,
  type StageContentOverride,
  type StageDisplayState,
  type StageRole,
  type ThemePreset,
} from '@verse-cast/shared'
import { useDesktopDisplays } from '../../hooks/useDesktopDisplays'
import { useNdiState } from '../../hooks/useNdiState'
import { syncStage } from '../../lib/api'
import { Combobox } from '../Combobox'
import { ndiStatusLabel, ndiStatusTitle } from '../NdiStatusBadge'
import { PreviewStage } from '../PreviewStage'
import { SegmentField } from '../design/fields'
import { OutputsPreview } from './OutputsPreview'
import { Switch } from './Switch'

interface OutputsMatrixProps {
  stages: StageConfig[]
  stageStates: Record<string, StageDisplayState>
  /** Écrans qui reçoivent chaque sortie. */
  receivers: Record<string, number>
  liveStageIds: string[]
  themePresets: ThemePreset[]
  translations: Array<{ code: string; name: string }>
  onToggleLive: (stageId: string, enabled: boolean) => void
  onUpdateStage: (stageId: string, patch: Partial<StageConfig>) => void
  onCreateStage: (name: string, role: StageRole) => void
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

interface InlineTextProps {
  value: string
  label: string
  mono?: boolean
  onSave: (value: string) => void
}

function InlineText({ value, label, mono = false, onSave }: InlineTextProps) {
  return (
    <input
      key={value}
      type="text"
      className="rg-inline-input"
      data-mono={mono || undefined}
      defaultValue={value}
      maxLength={60}
      aria-label={label}
      onBlur={(event) => {
        const next = event.target.value.trim()
        if (next && next !== value) onSave(next)
        else event.target.value = value
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.currentTarget.value = value
        if (event.key === 'Enter' || event.key === 'Escape') {
          event.preventDefault()
          event.currentTarget.blur()
        }
      }}
    />
  )
}

/** Valeur du menu, jamais un code de traduction. */
const HIDDEN = '__masque'

const ROLE_OPTIONS = STAGE_ROLES.map((role) => ({ value: role.id, label: role.label, description: role.description }))

const SONG_OPTIONS: Array<{ value: NonNullable<StageContentOverride['songs']>; label: string }> = [
  { value: 'program', label: "Comme l'opérateur" },
  { value: 'lyrics', label: 'Paroles' },
  { value: 'both', label: 'Paroles et traduction' },
  { value: 'translation', label: 'Traduction seule' },
  { value: 'hide', label: 'Ne pas afficher' },
]

/** Constat en clair : cette sortie arrive-t-elle quelque part ? */
function receptionOf(live: boolean, screens: number, ndi: NdiRuntimeState | null): { ok: boolean; label: string } {
  if (!live) return { ok: true, label: 'Désactivée' }
  if (screens === 0 && !ndi?.running) return { ok: false, label: 'Aucun écran connecté' }
  const count = screens > 0 ? `${screens} écran${screens > 1 ? 's' : ''}` : ''
  return { ok: true, label: `Reçue : ${[count, ndi?.running ? 'NDI' : ''].filter(Boolean).join(' + ')}` }
}

export function OutputsMatrix({
  stages,
  stageStates,
  receivers,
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
  const { ndiStates, refreshNdiState } = useNdiState()
  const [newName, setNewName] = useState('')
  const [view, setView] = useState<'table' | 'preview'>('table')
  const full = stages.length >= MAX_STAGES

  // Une sortie qui vient d'être créée n'a pas encore d'état NDI.
  const missingNdi = stages.filter((stage) => !ndiStates[stage.id]).map((stage) => stage.id).join()
  useEffect(() => {
    if (missingNdi) refreshNdiState().catch(console.error)
  }, [missingNdi, refreshNdiState])

  const themeOptions = themePresets.map((preset) => ({ value: preset.id, label: preset.name }))
  const translationOptions = [
    { value: '', label: "Comme l'opérateur" },
    ...translations.map((item) => ({ value: item.code, label: item.code, description: item.name })),
    { value: HIDDEN, label: 'Ne pas afficher' },
  ]

  const reception = (stage: StageConfig) =>
    receptionOf(stage.enabled && liveStageIds.includes(stage.id), receivers[stage.id] ?? 0, ndiStates[stage.id] ?? null)

  function addSpecial(role: StageRole, label: string) {
    const count = stages.filter((stage) => stage.role === role).length
    onCreateStage(count > 0 ? `${label} ${count + 1}` : label, role)
  }

  async function resync(stage: StageConfig) {
    try {
      await syncStage(stage.id)
      notify(`${stage.name} : écrans resynchronisés.`, 'success')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Resynchronisation impossible.', 'error')
    }
  }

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
          <span className="rg-spacer" />
          <SegmentField
            label="Présentation des sorties"
            value={view}
            options={[
              { value: 'table', label: 'Réglages' },
              { value: 'preview', label: 'Aperçus' },
            ]}
            onChange={setView}
          />
        </header>
        {view === 'preview' ? (
          <OutputsPreview
            stages={stages}
            stageStates={stageStates}
            receptionOf={reception}
            outputUrl={outputUrl}
            onUpdateStage={onUpdateStage}
            onCustomizeStage={onCustomizeStage}
          />
        ) : (
        <div className="rg-matrix-scroll">
          <table className="rg-matrix">
            <thead>
              <tr>
                <th scope="col">Sortie</th>
                <th scope="col">Diffusion</th>
                <th scope="col">Type</th>
                <th scope="col">Versets</th>
                <th scope="col">Chants</th>
                <th scope="col">Thème</th>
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
                const received = reception(stage)
                const role = stageRole(stage)
                const display = displays.find((item) => item.id === stage.electron?.displayId)
                return (
                  <tr key={stage.id}>
                    <th scope="row">
                      <div className="rg-matrix-name">
                        <span className="rg-tile" data-live={live || undefined} data-tally={(live && state?.mode === 'verse') || undefined}>
                          <span className="rg-tile-screen">{state ? <PreviewStage state={state} /> : null}</span>
                        </span>
                        <div className="rg-matrix-title">
                          <InlineText value={stage.name} label={`Nom de la sortie ${stage.name}`} onSave={(name) => onUpdateStage(stage.id, { name })} />
                          <small data-warning={!received.ok || undefined}>{received.label}</small>
                        </div>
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
                        value={role.id}
                        options={ROLE_OPTIONS}
                        ariaLabel={`Type de ${stage.name}`}
                        onChange={(value) => {
                          const next = STAGE_ROLES.find((item) => item.id === value)!
                          if (next.id !== role.id) onUpdateStage(stage.id, { role: next.id, themeId: next.themeId })
                        }}
                      />
                    </td>
                    <td>
                      <Combobox
                        fullWidth
                        disabled={role.id === 'horloge'}
                        value={stage.contentOverride?.verses === 'hide' ? HIDDEN : (stage.contentOverride?.translation ?? '')}
                        options={translationOptions}
                        ariaLabel={`Versets sur ${stage.name}`}
                        onChange={(value) =>
                          onUpdateStage(stage.id, {
                            contentOverride: {
                              ...stage.contentOverride,
                              verses: value === HIDDEN ? 'hide' : 'show',
                              translation: value === HIDDEN ? (stage.contentOverride?.translation ?? null) : value || null,
                            },
                          })
                        }
                      />
                    </td>
                    <td>
                      <Combobox
                        fullWidth
                        disabled={role.id === 'horloge'}
                        value={stage.contentOverride?.songs ?? 'program'}
                        options={SONG_OPTIONS}
                        ariaLabel={`Chants sur ${stage.name}`}
                        onChange={(value) =>
                          onUpdateStage(stage.id, {
                            contentOverride: { ...stage.contentOverride, songs: value as StageContentOverride['songs'] },
                          })
                        }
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
                          <InlineText
                            mono
                            value={stage.ndi.sourceName}
                            label={`Nom de la source NDI de ${stage.name}`}
                            onSave={(sourceName) => onUpdateStage(stage.id, { ndi: { ...stage.ndi, sourceName } })}
                          />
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
                          title="Resynchroniser les écrans de cette sortie"
                          aria-label={`Resynchroniser ${stage.name}`}
                          onClick={() => void resync(stage)}
                        >
                          <RefreshCw className="rg-icon-sm" />
                        </button>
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
        )}
        <form
          className="rg-matrix-add"
          onSubmit={(event) => {
            event.preventDefault()
            const name = newName.trim()
            if (!name) return
            onCreateStage(name, 'public')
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
          {STAGE_ROLES.filter((role) => role.id !== 'public').map((role) => (
            <button key={role.id} type="button" className="rg-btn" disabled={full} title={role.description} onClick={() => addSpecial(role.id, role.label)}>
              <Plus className="rg-icon-sm" aria-hidden="true" />
              {role.label}
            </button>
          ))}
        </form>
      </div>
    </main>
  )
}
