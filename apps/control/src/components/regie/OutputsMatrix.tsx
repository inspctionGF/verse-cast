import { useEffect, useRef, useState } from 'react'
import { Copy, ExternalLink, LayoutGrid, MonitorPlay, Palette, Plus, RefreshCw, Trash2, TriangleAlert } from 'lucide-react'
import {
  MAX_STAGES,
  STAGE_ROLES,
  stageRole,
  type StageConfig,
  type StageContentOverride,
  type StageDisplayState,
  type StageRole,
  type ThemePreset,
  songOutputs,
} from '@verse-cast/shared'
import { useDesktopDisplays } from '../../hooks/useDesktopDisplays'
import { useNdiState } from '../../hooks/useNdiState'
import { syncStage } from '../../lib/api'
import { projectionLabel, receptionOf, stageOutputUrl } from '../../lib/stage-outputs'
import { Combobox } from '../Combobox'
import { ndiStatusLabel, ndiStatusTitle } from '../NdiStatusBadge'
import { PreviewStage } from '../PreviewStage'
import { SegmentField } from '../design/fields'
import { InlineText } from './InlineText'
import { HIDDEN_VERSES, SONG_LINES_OPTIONS, SONG_OPTIONS, songLinesPatch, songLinesValue, songLinesWarning, versesPatch, versesValue } from './output-content'
import { OutputPanel } from './OutputPanel'
import { Switch } from './Switch'
import { useDialogs } from '../dialogs/DialogsProvider'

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
  onOpenPreviews: () => void
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void
}

const ROLE_OPTIONS = STAGE_ROLES.map((role) => ({ value: role.id, label: role.label, description: role.description }))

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
  onOpenPreviews,
  notify,
}: OutputsMatrixProps) {
  const { isDesktop, displays } = useDesktopDisplays()
  const { confirm } = useDialogs()
  const { ndiStates, refreshNdiState } = useNdiState()
  const [view, setView] = useState<'panel' | 'table'>('panel')
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const current = stages.find((stage) => stage.id === currentId) ?? stages[0]
  const outputs = songOutputs({ stages, liveStageIds })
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
    { value: HIDDEN_VERSES, label: 'Ne pas afficher' },
  ]

  const reception = (stage: StageConfig) =>
    receptionOf(stage.enabled && liveStageIds.includes(stage.id), receivers[stage.id] ?? 0, ndiStates[stage.id] ?? null)

  function addStage(role: StageRole, label: string) {
    const taken = new Set(stages.map((stage) => stage.name))
    let name = label
    for (let index = 2; taken.has(name); index += 1) name = `${label} ${index}`
    onCreateStage(name, role)
  }

  // La sortie qu'on vient d'ajouter s'ouvre aussitôt.
  const knownIds = useRef<string[] | null>(null)
  useEffect(() => {
    const ids = stages.map((stage) => stage.id)
    const added = knownIds.current?.length ? ids.find((id) => !knownIds.current!.includes(id)) : undefined
    knownIds.current = ids
    if (added) setCurrentId(added)
  }, [stages])

  useEffect(() => {
    if (!adding) return
    const close = (event: PointerEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !(event.target instanceof Element && event.target.closest('.rg-canvas-menu'))) setAdding(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [adding])

  async function remove(stage: StageConfig) {
    const accepted = await confirm({
      title: `Supprimer « ${stage.name} » ?`,
      message: 'Ses réglages seront perdus et les écrans branchés dessus resteront vides.',
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (accepted) onDeleteStage(stage.id)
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
      await navigator.clipboard.writeText(stageOutputUrl(stage))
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
          <button type="button" className="rg-btn" onClick={onOpenPreviews}>
            <LayoutGrid className="rg-icon-sm" aria-hidden="true" />
            Aperçu des sorties
          </button>
          <SegmentField
            label="Présentation des sorties"
            value={view}
            options={[
              { value: 'panel', label: 'Par sortie' },
              { value: 'table', label: 'Tableau' },
            ]}
            onChange={setView}
          />
        </header>
        <div className="rg-output-tabs">
          <div className="rg-tabs" role="tablist" aria-label="Sorties" hidden={view !== 'panel'}>
            {stages.map((stage) => (
              <button key={stage.id} type="button" role="tab" aria-selected={stage.id === current?.id} onClick={() => setCurrentId(stage.id)}>
                {stage.enabled && liveStageIds.includes(stage.id) && stageStates[stage.id]?.mode === 'verse' ? <span className="rg-air-dot" aria-label="À l'antenne" /> : null}
                <span>{stage.name}</span>
              </button>
            ))}
          </div>
          <div className="rg-canvas-menu" data-tour="add-output">
            <button type="button" className="rg-btn" disabled={full} aria-expanded={adding} data-tip={full ? `Maximum ${MAX_STAGES} sorties` : 'Ajouter une sortie'} onClick={() => setAdding(!adding)}>
              <Plus className="rg-icon-sm" aria-hidden="true" />
              Ajouter
            </button>
            {adding ? (
              <ul className="rg-canvas-pop rg-canvas-variables">
                {STAGE_ROLES.map((role) => (
                  <li key={role.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setAdding(false)
                        addStage(role.id, role.id === 'public' ? 'Nouvelle sortie' : role.label)
                      }}
                    >
                      <span>{role.label}</span>
                      <small>{role.description}</small>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
        {view === 'panel' && current ? (
          <OutputPanel
            key={current.id}
            stage={current}
            state={stageStates[current.id]}
            live={current.enabled && liveStageIds.includes(current.id)}
            ndi={ndiStates[current.id] ?? null}
            reception={reception(current)}
            linesWarning={songLinesWarning(outputs, current.id)}
            themeOptions={themeOptions}
            translationOptions={translationOptions}
            display={isDesktop ? projectionLabel(current, displays) : null}
            deletable={stages.length > 1}
            onToggleLive={onToggleLive}
            onUpdateStage={onUpdateStage}
            onDelete={() => void remove(current)}
            onCustomizeStage={onCustomizeStage}
            onOpenProjection={onOpenProjection}
            onResync={() => void resync(current)}
            onCopyLink={() => void copyLink(current)}
            notify={notify}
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
                <th scope="col">Lignes</th>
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
                const linesWarning = songLinesWarning(outputs, stage.id)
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
                        value={versesValue(stage)}
                        options={translationOptions}
                        ariaLabel={`Versets sur ${stage.name}`}
                        onChange={(value) => onUpdateStage(stage.id, versesPatch(stage, value))}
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
                        disabled={role.id === 'horloge' || stage.contentOverride?.songs === 'hide'}
                        value={songLinesValue(stage)}
                        options={SONG_LINES_OPTIONS}
                        ariaLabel={`Lignes de chant par écran sur ${stage.name}`}
                        onChange={(value) => onUpdateStage(stage.id, songLinesPatch(stage, value))}
                      />
                      {linesWarning ? (
                        <small className="rg-lines-warning" data-tip={linesWarning} tabIndex={0}>
                          <TriangleAlert className="rg-icon-sm" aria-hidden="true" />
                          Se décale
                        </small>
                      ) : null}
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
                        <span data-tip={ndiStatusTitle(ndi)}>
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
                          {projectionLabel(stage, displays) || 'Choisir'}
                        </button>
                      </td>
                    ) : null}
                    <td>
                      <div className="rg-matrix-actions">
                        <button
                          type="button"
                          className="rg-btn rg-btn-icon"
                          data-tip="Resynchroniser les écrans de cette sortie"
                          aria-label={`Resynchroniser ${stage.name}`}
                          onClick={() => void resync(stage)}
                        >
                          <RefreshCw className="rg-icon-sm" />
                        </button>
                        <button
                          type="button"
                          className="rg-btn rg-btn-icon"
                          data-tip="Copier le lien pour OBS"
                          aria-label={`Copier le lien OBS de ${stage.name}`}
                          onClick={() => void copyLink(stage)}
                        >
                          <Copy className="rg-icon-sm" />
                        </button>
                        <a
                          className="rg-btn rg-btn-icon"
                          href={stageOutputUrl(stage)}
                          target="_blank"
                          rel="noreferrer"
                          data-tip="Ouvrir la sortie"
                          aria-label={`Ouvrir la sortie ${stage.name}`}
                        >
                          <ExternalLink className="rg-icon-sm" />
                        </a>
                        <button
                          type="button"
                          className="rg-btn rg-btn-icon"
                          data-tip="Modifier dans Design"
                          aria-label={`Modifier ${stage.name} dans Design`}
                          onClick={() => onCustomizeStage(stage.id)}
                        >
                          <Palette className="rg-icon-sm" />
                        </button>
                        <button
                          type="button"
                          className="rg-btn rg-btn-icon"
                          data-tip="Supprimer la sortie"
                          aria-label={`Supprimer ${stage.name}`}
                          disabled={stages.length <= 1}
                          onClick={() => void remove(stage)}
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
      </div>
    </main>
  )
}
