import { useMemo } from 'react'
import { ExternalLink, Eye, Monitor, MonitorOff, Palette, Radio } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { DisplayState, StageConfig, StageDisplayState } from '@verse-cast/shared'
import { DEFAULT_THEME, buildStageOutputUrl, normalizeThemeConfig, verseCastRendererUrl } from '@verse-cast/shared'
import { liveReferenceLabel } from '../lib/verse-utils'
import { CollapsiblePane } from './CollapsiblePane'
import { PreviewStage } from './PreviewStage'

interface LivePreviewProps {
  state: DisplayState
  connected: boolean
  onBlack: () => void
  busy?: boolean
  pendingState?: DisplayState | null
  pendingLoading?: boolean
  showPending?: boolean
  previewOnly?: boolean
  stages?: StageConfig[]
  stageStates?: Record<string, StageDisplayState>
  previewStageId?: string
  onSelectPreviewStage?: (stageId: string) => void
}

export function LivePreview({
  state,
  connected,
  onBlack,
  busy = false,
  pendingState = null,
  pendingLoading = false,
  showPending = false,
  previewOnly = false,
  stages = [],
  stageStates = {},
  previewStageId,
  onSelectPreviewStage,
}: LivePreviewProps) {
  const activePreviewStageId = previewStageId ?? stages[0]?.id
  const activeStage = activePreviewStageId
    ? stages.find((stage) => stage.id === activePreviewStageId)
    : undefined
  const tabStageState = activePreviewStageId ? stageStates[activePreviewStageId] : null
  const baseState = tabStageState ?? state

  const outputBase = import.meta.env.DEV ? verseCastRendererUrl() : '/output/'
  const outputUrl = activePreviewStageId
    ? buildStageOutputUrl(
        outputBase,
        activePreviewStageId,
        Boolean(activeStage?.output.transparent),
      )
    : import.meta.env.DEV
      ? verseCastRendererUrl()
      : '/output/?transparent=1'
  const liveRef = liveReferenceLabel(baseState)
  const pendingRef = pendingState ? liveReferenceLabel(pendingState) : null
  const hasOnAirSplit = Boolean(showPending && liveRef && !previewOnly && baseState.mode === 'verse')

  const modeLabel = previewOnly && showPending
    ? 'Aperçu seul'
    : hasOnAirSplit
      ? 'Aperçu · Programme'
      : showPending
        ? 'Aperçu'
        : baseState.mode === 'black'
          ? 'Écran noir'
          : baseState.mode === 'verse'
            ? 'Programme'
            : 'Vide'

  const modeLabelShort = previewOnly && showPending
    ? 'Aperçu'
    : hasOnAirSplit
      ? 'Prog.'
      : showPending
        ? 'Aperçu'
        : baseState.mode === 'black'
          ? 'Noir'
          : baseState.mode === 'verse'
            ? 'Prog.'
            : 'Vide'
  const isLive = !showPending && connected && baseState.mode === 'verse'

  const livePreviewState = useMemo(() => {
    const mergedTheme = normalizeThemeConfig(baseState.theme ?? {})
    return { ...baseState, theme: mergedTheme }
  }, [baseState])

  const stageState = useMemo(() => {
    if (showPending && pendingState) {
      const mergedTheme = normalizeThemeConfig(
        pendingState.theme ?? baseState.theme ?? DEFAULT_THEME,
      )
      return { ...pendingState, theme: mergedTheme }
    }
    return livePreviewState
  }, [showPending, pendingState, livePreviewState, baseState.theme])

  const forceTransparent = Boolean(stageState.theme?.outputTransparent)

  const designerUrl = activePreviewStageId
    ? `/designer?stage=${encodeURIComponent(activePreviewStageId)}`
    : '/designer'

  return (
    <CollapsiblePane id="panel-preview" className="vc-collapsible-pane-grow vc-preview-pane">
      <CollapsiblePane.Header className="vc-panel-header vc-preview-panel-header">
        <div className="vc-panel-header-leading">
          <div className="vc-panel-title vc-preview-title" data-tip="Moniteurs">
            <span className="vc-preview-title-icon" aria-hidden="true">
              <Monitor className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            </span>
            <span className="vc-preview-title-copy">
              <span className="vc-panel-title-label">Moniteurs</span>
              <span className="vc-preview-title-meta">
                {activeStage?.output.transparent ? 'Fond transparent' : 'Sortie opaque'}
              </span>
            </span>
          </div>
          {stages.length > 1 ? (
            <div
              className="vc-stage-tabs vc-stage-tabs-inline vc-preview-stage-tabs"
              role="tablist"
              aria-label="Stages de prévisualisation"
            >
              {stages.map((stage) => (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  aria-selected={activePreviewStageId === stage.id}
                  data-tip={stage.name}
                  className={`vc-stage-tab${
                    activePreviewStageId === stage.id ? ' vc-stage-tab-active' : ''
                  }`}
                  onClick={() => onSelectPreviewStage?.(stage.id)}
                >
                  {stage.name}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div className="vc-panel-header-actions vc-preview-header-actions">
          <span
            className={`vc-live-mode-pill ${
              previewOnly && showPending
                ? 'vc-live-mode-pill-preview-only'
                : hasOnAirSplit
                  ? 'vc-live-mode-pill-pending'
                  : showPending
                    ? 'vc-live-mode-pill-pending'
                    : baseState.mode === 'verse'
                      ? 'vc-live-mode-pill-on'
                      : 'vc-live-mode-pill-off'
            }`}
            data-tip={modeLabel}
          >
            <span className="vc-live-mode-pill-long">{modeLabel}</span>
            <span className="vc-live-mode-pill-short">{modeLabelShort}</span>
          </span>
          <div className="vc-panel-output-rail vc-preview-output-rail">
            <Link
              to={designerUrl}
              className="vc-btn vc-btn-ghost vc-btn-icon vc-preview-header-action text-xs"
              data-tip="Ouvrir le Studio Designer"
            >
              <Palette className="h-3 w-3 shrink-0" strokeWidth={2} />
              <span className="vc-panel-header-link-label">Designer</span>
            </Link>
            <a
              href={outputUrl}
              target="_blank"
              rel="noreferrer"
              className="vc-btn vc-btn-ghost vc-btn-icon vc-preview-header-action vc-panel-output-link text-xs"
              data-tip="Ouvrir la sortie OBS"
            >
              <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={2} />
              <span className="vc-panel-header-link-label">Sortie OBS</span>
            </a>
            <button
              type="button"
              onClick={onBlack}
              disabled={busy}
              aria-label="Écran noir"
              aria-pressed={baseState.mode === 'black'}
              data-tip="Écran noir (B ou Échap)"
              className={`vc-btn vc-btn-ghost vc-preview-header-action vc-preview-black-btn${
                baseState.mode === 'black' ? ' vc-preview-black-btn-on' : ''
              }`}
            >
              <MonitorOff className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            </button>
          </div>
        </div>
      </CollapsiblePane.Header>

      <CollapsiblePane.Body className="vc-live-scroll vc-scroll">
        <div className="vc-live-preview-stage-wrap">
          {hasOnAirSplit ? (
            <div className="vc-preview-dual">
              <section
                className="vc-preview-dual-pane vc-preview-dual-pane-staging"
                aria-label="Aperçu"
              >
                <p className="vc-preview-dual-label">
                  <Eye className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  Aperçu
                  {pendingRef ? (
                    <>
                      {' '}
                      · <span className="vc-ref">{pendingRef}</span>
                    </>
                  ) : null}
                </p>
                <PreviewStage
                  state={stageState}
                  loading={pendingLoading}
                  forceTransparent={forceTransparent}
                  shellClassName="vc-preview-stage-shell-pending"
                  stageClassName="vc-preview-stage-pending"
                />
              </section>

              <section
                className="vc-preview-dual-pane vc-preview-dual-pane-onair"
                aria-label="Programme"
              >
                <p className="vc-preview-dual-label vc-preview-dual-label-live">
                  <Radio className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  Programme
                  {liveRef ? (
                    <>
                      {' '}
                      · <span className="vc-ref">{liveRef}</span>
                    </>
                  ) : null}
                </p>
                <PreviewStage
                  state={livePreviewState}
                  shellClassName="vc-preview-stage-shell-live vc-preview-stage-shell-compact"
                  stageClassName="vc-preview-stage-live"
                />
              </section>
            </div>
          ) : (
            <PreviewStage
              state={stageState}
              loading={pendingLoading && showPending}
              forceTransparent={forceTransparent}
              shellClassName={`${isLive ? 'vc-preview-stage-shell-live' : ''}${
                showPending ? ' vc-preview-stage-shell-pending' : ''
              }`.trim()}
              stageClassName={`${isLive ? 'vc-preview-stage-live' : ''}${
                showPending ? ' vc-preview-stage-pending' : ''
              }`.trim()}
            />
          )}

          {!connected && (
            <p className="vc-live-disconnected">
              <Radio className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
              Connexion WebSocket interrompue.
            </p>
          )}
        </div>
      </CollapsiblePane.Body>
    </CollapsiblePane>
  )
}
