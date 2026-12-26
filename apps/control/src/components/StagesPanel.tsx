import { memo, useEffect, useState } from 'react'
import {
  Copy,
  Layers,
  MonitorPlay,
  Palette,
  Plus,
  Radio,
  Trash2,
} from 'lucide-react'
import type { StageConfig, StageDisplayState, ThemePreset } from '@verse-cast/shared'
import { CollapsiblePane } from './CollapsiblePane'
import { Combobox } from './Combobox'
import { Tooltip } from './Tooltip'
import { useDesktopDisplays } from '../hooks/useDesktopDisplays'

interface StagesPanelProps {
  stages: StageConfig[]
  stageStates: Record<string, StageDisplayState>
  themePresets: ThemePreset[]
  previewStageId: string
  liveStageIds: string[]
  translations: Array<{ code: string; name: string }>
  busy?: boolean
  onSetPreview: (stageId: string) => void
  onToggleLive: (stageId: string, enabled: boolean) => void
  onUpdateStage: (stageId: string, patch: Partial<StageConfig>) => void
  onCreateStage: (name: string) => void
  onDeleteStage: (stageId: string) => void
  onCustomizeStage?: (stageId: string) => void
  onOpenProjection?: (stageId?: string) => void
  isDesktop?: boolean
}

function StageNameField({
  stageId,
  name,
  disabled,
  onSave,
}: {
  stageId: string
  name: string
  disabled?: boolean
  onSave: (name: string) => void
}) {
  const [localName, setLocalName] = useState(name)

  useEffect(() => {
    setLocalName(name)
  }, [name, stageId])

  function commit() {
    const trimmed = localName.trim()
    if (!trimmed) {
      setLocalName(name)
      return
    }
    if (trimmed !== name) {
      onSave(trimmed)
    }
  }

  return (
    <input
      type="text"
      value={localName}
      disabled={disabled}
      aria-label={`Nom du stage ${name}`}
      className="vc-stage-strip-name"
      onChange={(event) => setLocalName(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          event.currentTarget.blur()
        }
        if (event.key === 'Escape') {
          event.preventDefault()
          setLocalName(name)
          event.currentTarget.blur()
        }
      }}
    />
  )
}

function resolveThemeLabel(themeId: string, presets: ThemePreset[]): string {
  return presets.find((preset) => preset.id === themeId)?.name ?? themeId
}

function buildStageTooltip(
  stage: StageConfig,
  themeLabel: string,
  displayLabel: string | null,
  runtime: StageDisplayState | undefined,
): string {
  const lines = [
    `Thème : ${themeLabel}`,
    `NDI : ${stage.ndi.sourceName}`,
    `Sortie : ${stage.output.transparent ? 'transparente' : 'opaque'} · ${stage.output.width}×${stage.output.height}`,
  ]
  if (displayLabel) {
    lines.push(`Projection : ${displayLabel}`)
  }
  if (runtime?.mode === 'verse' && runtime.verses[0]) {
    lines.push(
      `En direct : ${runtime.verses[0].reference} (${runtime.verses[0].translationCode})`,
    )
  }
  return lines.join('\n')
}

export const StagesPanel = memo(function StagesPanel({
  stages,
  stageStates,
  themePresets,
  previewStageId,
  liveStageIds,
  translations,
  busy = false,
  onSetPreview,
  onToggleLive,
  onUpdateStage,
  onCreateStage,
  onDeleteStage,
  onCustomizeStage,
  onOpenProjection,
  isDesktop = false,
}: StagesPanelProps) {
  const [newStageName, setNewStageName] = useState('')
  const { displays } = useDesktopDisplays()

  function resolveDisplayLabel(displayId: string): string {
    return displays.find((display) => display.id === displayId)?.label ?? displayId
  }

  const translationOptions = translations.map((item) => ({
    value: item.code,
    label: item.code,
  }))

  return (
    <CollapsiblePane
      id="panel-stages"
      defaultExpanded
      className="vc-stages-pane vc-stages-pane-bottom"
    >
      <CollapsiblePane.Header className="vc-panel-header vc-stages-pane-header">
        <div className="vc-panel-title vc-stages-heading">
          <span className="vc-stages-heading-icon" aria-hidden="true">
            <Layers className="h-3.5 w-3.5" strokeWidth={2} />
          </span>
          <span className="vc-stages-heading-copy">
            <span className="vc-stages-title">Stages</span>
            <span className="vc-stages-subtitle">Routage des sorties</span>
          </span>
        </div>
        <div className="vc-stages-pane-header-actions">
          {onOpenProjection ? (
            <button
              type="button"
              className="vc-btn vc-btn-ghost vc-btn-icon vc-stages-projection-action text-xs"
              disabled={busy || stages.length === 0}
              data-tip="Projection écran"
              onClick={() => onOpenProjection(previewStageId)}
            >
              <MonitorPlay className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            </button>
          ) : null}
          <span className="vc-stages-pane-summary">
            <span className="vc-stages-summary-pill">{liveStageIds.length} live</span>
            <span className="vc-stages-summary-pill">{stages.length} sortie(s)</span>
          </span>
        </div>
      </CollapsiblePane.Header>

      <CollapsiblePane.Body className="vc-stages-pane-body vc-scroll">
        {stages.length === 0 ? (
          <p className="vc-stage-empty">Chargement des stages…</p>
        ) : (
          <div className="vc-stages-strip-list">
            {stages.map((stage) => {
              const isPreview = stage.id === previewStageId
              const isLive = liveStageIds.includes(stage.id)
              const runtime = stageStates[stage.id]
              const themeLabel = resolveThemeLabel(stage.themeId, themePresets)
              const displayLabel = stage.electron?.displayId
                ? resolveDisplayLabel(stage.electron.displayId)
                : null
              const tooltip = buildStageTooltip(stage, themeLabel, displayLabel, runtime)

              return (
                <article
                  key={stage.id}
                  className={`vc-stage-strip${isPreview ? ' vc-stage-strip-preview' : ''}${
                    isLive ? ' vc-stage-strip-live' : ''
                  }`}
                  data-tip={tooltip}
                >
                  <div className="vc-stage-strip-main">
                    <label className="vc-stage-strip-live-toggle" data-tip="Diffuser en live">
                      <input
                        type="checkbox"
                        checked={stage.enabled && isLive}
                        disabled={busy}
                        onChange={(event) => onToggleLive(stage.id, event.target.checked)}
                      />
                      <Radio className="h-3 w-3 shrink-0" strokeWidth={2} />
                    </label>

                    <div className="vc-stage-strip-copy">
                      <StageNameField
                        stageId={stage.id}
                        name={stage.name}
                        disabled={busy}
                        onSave={(nextName) => onUpdateStage(stage.id, { name: nextName })}
                      />
                      {runtime?.mode === 'verse' && runtime.verses[0] ? (
                        <span className="vc-stage-strip-onair" data-tip="En direct">
                          {runtime.verses[0].reference}
                        </span>
                      ) : (
                        <span className="vc-stage-strip-state">Prêt</span>
                      )}
                    </div>
                  </div>

                  <span className="vc-stage-strip-theme" data-tip={`Thème : ${themeLabel}`}>
                    {themeLabel}
                  </span>

                  <div className="vc-stage-strip-trad">
                    <Combobox
                      value={stage.contentOverride?.translation ?? ''}
                      ariaLabel={`Traduction du stage ${stage.name}`}
                      options={[
                        { value: '', label: 'Op.' },
                        ...translationOptions,
                      ]}
                      onChange={(value) =>
                        onUpdateStage(stage.id, {
                          contentOverride: {
                            ...stage.contentOverride,
                            translation: value || null,
                          },
                        })
                      }
                      placeholder="Trad."
                    />
                  </div>

                  <div className="vc-stage-strip-actions">
                    <Tooltip label={isPreview ? 'Prévisualisation active' : 'Prévisualiser'}>
                      <button
                        type="button"
                        disabled={busy || isPreview}
                        aria-pressed={isPreview}
                        className={`vc-btn vc-btn-ghost vc-btn-icon vc-stage-strip-btn${
                          isPreview ? ' vc-stage-preview-active' : ''
                        }`}
                        onClick={() => onSetPreview(stage.id)}
                      >
                        <Copy className="h-3 w-3" strokeWidth={2} />
                      </button>
                    </Tooltip>

                    {onCustomizeStage ? (
                      <Tooltip label="Ouvrir le designer">
                        <button
                          type="button"
                          disabled={busy}
                          className="vc-btn vc-btn-ghost vc-btn-icon vc-stage-strip-btn"
                          onClick={() => onCustomizeStage(stage.id)}
                        >
                          <Palette className="h-3 w-3" strokeWidth={2} />
                        </button>
                      </Tooltip>
                    ) : null}

                    {isDesktop && onOpenProjection ? (
                      <Tooltip label="Projeter sur un écran">
                        <button
                          type="button"
                          disabled={busy}
                          className="vc-btn vc-btn-ghost vc-btn-icon vc-stage-strip-btn"
                          onClick={() => onOpenProjection(stage.id)}
                        >
                          <MonitorPlay className="h-3 w-3" strokeWidth={2} />
                        </button>
                      </Tooltip>
                    ) : null}

                    {stages.length > 1 ? (
                      <Tooltip label="Supprimer le stage">
                        <button
                          type="button"
                          disabled={busy}
                          className="vc-btn vc-btn-ghost vc-btn-icon vc-stage-strip-btn"
                          onClick={() => onDeleteStage(stage.id)}
                        >
                          <Trash2 className="h-3 w-3" strokeWidth={2} />
                        </button>
                      </Tooltip>
                    ) : null}
                  </div>
                </article>
              )
            })}
          </div>
        )}

        <form
          className="vc-stage-create-row"
          onSubmit={(event) => {
            event.preventDefault()
            const name = newStageName.trim()
            if (!name) return
            onCreateStage(name)
            setNewStageName('')
          }}
        >
          <input
            type="text"
            value={newStageName}
            onChange={(event) => setNewStageName(event.target.value)}
            placeholder="Nouveau stage"
            className="vc-input vc-stage-create-input"
            disabled={busy || stages.length >= 4}
          />
          <button
            type="submit"
            disabled={busy || stages.length >= 4 || !newStageName.trim()}
            className="vc-btn vc-btn-secondary vc-stage-create-btn"
            data-tip="Ajouter un stage"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
          </button>
        </form>
        {stages.length >= 4 ? (
          <p className="vc-stage-limit-note">Maximum 4 stages.</p>
        ) : null}
      </CollapsiblePane.Body>
    </CollapsiblePane>
  )
})
