import { type ReactNode } from 'react'
import {
  BookOpen,
  ExternalLink,
  Layers,
  Monitor,
  Ratio,
  Wifi,
  WifiOff,
} from 'lucide-react'
import type { DisplayState, StageConfig } from '@verse-cast/shared'
import {
  buildStageOutputUrl,
  DESIGNER_SAMPLE_REFERENCE,
  DESIGNER_SAMPLE_TEXT,
  DESIGNER_SAMPLE_TRANSLATION,
  verseCastRendererUrl,
} from '@verse-cast/shared'
import { PreviewStage } from './PreviewStage'

interface DesignerPreviewPanelProps {
  previewState: DisplayState
  forceTransparent: boolean
  connected: boolean
  stages: StageConfig[]
  activePreviewStageId?: string
  modeLabel: string
  isLive: boolean
  onSelectStage: (stageId: string) => void
}

function PreviewInfoCard({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof Monitor
  title: string
  children: ReactNode
}) {
  return (
    <article className="vc-designer-preview-card vc-designer-preview-card-compact">
      <header className="vc-designer-preview-card-head">
        <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--vc-accent)]" strokeWidth={2} aria-hidden="true" />
        <span>{title}</span>
      </header>
      <div className="vc-designer-preview-card-body">{children}</div>
    </article>
  )
}

function PreviewDetailBadge({
  icon: Icon,
  label,
  value,
  tone = 'default',
}: {
  icon: typeof Monitor
  label: string
  value: string
  tone?: 'default' | 'success' | 'warning'
}) {
  return (
    <span className={`vc-designer-meta-pill vc-designer-meta-pill-${tone}`}>
      <Icon className="h-3 w-3 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span className="vc-designer-meta-pill-label">{label}</span>
      <span className="vc-designer-meta-pill-value">{value}</span>
    </span>
  )
}

export function DesignerPreviewPanel({
  previewState,
  forceTransparent,
  connected,
  stages,
  activePreviewStageId,
  modeLabel,
  isLive,
  onSelectStage,
}: DesignerPreviewPanelProps) {
  const outputBase = import.meta.env.DEV ? verseCastRendererUrl() : '/output/'
  const activeStage = stages.find((stage) => stage.id === activePreviewStageId)
  const outputUrl = activePreviewStageId
    ? buildStageOutputUrl(
        outputBase,
        activePreviewStageId,
        Boolean(activeStage?.output.transparent),
      )
    : import.meta.env.DEV
      ? verseCastRendererUrl()
      : '/output/?transparent=1'

  const primaryVerse = previewState.verses[0]
  const translationLabel =
    previewState.layout === 'dual'
      ? previewState.verses.map((verse) => verse.translationCode).join(' · ')
      : DESIGNER_SAMPLE_TRANSLATION
  const outputTransparent = forceTransparent || Boolean(activeStage?.output.transparent)
  const resolutionLabel = `${activeStage?.output.width ?? 1920}×${activeStage?.output.height ?? 1080}`

  return (
    <aside className="vc-designer-page-preview vc-designer-canvas">
      <div className="vc-designer-rail-head">
        <div className="vc-panel-header-leading">
          <div className="vc-panel-title vc-designer-rail-title">
            <Monitor className="h-3.5 w-3.5 text-[var(--vc-accent)]" strokeWidth={2} />
            Aperçu thème
          </div>
          {stages.length > 1 ? (
            <div
              className="vc-stage-tabs vc-stage-tabs-inline vc-designer-rail-tabs"
              role="tablist"
              aria-label="Stages de prévisualisation"
            >
              {stages.map((stage) => (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  aria-selected={activePreviewStageId === stage.id}
                  className={`vc-stage-tab${
                    activePreviewStageId === stage.id ? ' vc-stage-tab-active' : ''
                  }`}
                  onClick={() => onSelectStage(stage.id)}
                >
                  {stage.name}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div className="vc-panel-header-actions">
          <span
            className={`vc-live-mode-pill ${
              isLive ? 'vc-live-mode-pill-on' : 'vc-live-mode-pill-off'
            }`}
          >
            {modeLabel}
          </span>
          <a
            href={outputUrl}
            target="_blank"
            rel="noreferrer"
            className="vc-btn vc-btn-ghost vc-btn-icon vc-panel-output-link text-xs"
            title="Ouvrir la sortie OBS"
          >
            <span className="vc-panel-header-link-label">Sortie OBS</span>
            <ExternalLink className="h-3 w-3" strokeWidth={2} />
          </a>
        </div>
      </div>

      <div className="vc-designer-canvas-stage">
        <div className="vc-designer-canvas-fit">
          <div className="vc-designer-rail-stage-frame vc-designer-canvas-frame">
            <PreviewStage
              state={previewState}
              forceTransparent={forceTransparent}
              large
              shellClassName={isLive ? 'vc-preview-stage-shell-live' : ''}
              stageClassName={isLive ? 'vc-preview-stage-live' : ''}
            />
          </div>
        </div>
      </div>

      <section className="vc-designer-canvas-meta" aria-label="Détails de la sortie">
        <div className="vc-designer-canvas-meta-head">
          <p className="vc-designer-canvas-meta-title">Détails de la sortie</p>
          <div className="vc-designer-meta-pills">
            <PreviewDetailBadge icon={Layers} label="Sortie" value={activeStage?.name ?? '-'} />
            <PreviewDetailBadge icon={Ratio} label="Sortie" value={resolutionLabel} />
            <PreviewDetailBadge
              icon={BookOpen}
              label="Exemple"
              value={primaryVerse?.reference ?? DESIGNER_SAMPLE_REFERENCE}
            />
            <PreviewDetailBadge
              icon={connected ? Wifi : WifiOff}
              label="État"
              value={connected ? 'OK' : 'Off'}
              tone={connected ? 'success' : 'warning'}
            />
          </div>
        </div>

        <div className="vc-designer-page-preview-cards vc-designer-canvas-cards vc-designer-canvas-cards-always">
          <PreviewInfoCard icon={Layers} title="Sortie active">
            <p className="vc-designer-preview-card-value">{activeStage?.name ?? '-'}</p>
            <p className="vc-designer-preview-card-meta">
              Texte d&apos;exemple pour prévisualiser le thème
            </p>
          </PreviewInfoCard>

          <PreviewInfoCard icon={Ratio} title="Sortie vidéo">
            <p className="vc-designer-preview-card-value">{resolutionLabel}</p>
            <p className="vc-designer-preview-card-meta">
              {outputTransparent ? 'Fond transparent (OBS)' : 'Fond opaque'}
            </p>
          </PreviewInfoCard>

          <PreviewInfoCard icon={BookOpen} title="Texte d'exemple">
            <p className="vc-designer-preview-card-value vc-ref">
              {primaryVerse?.reference ?? DESIGNER_SAMPLE_REFERENCE}
            </p>
            <p className="vc-designer-preview-card-meta">
              {translationLabel} · aperçu designer
            </p>
            <p className="vc-designer-preview-card-snippet">
              {primaryVerse?.text ?? DESIGNER_SAMPLE_TEXT}
            </p>
          </PreviewInfoCard>

          <PreviewInfoCard icon={connected ? Wifi : WifiOff} title="Connexion">
            <p className="vc-designer-preview-card-value">
              {connected ? 'Synchronisé' : 'Hors ligne'}
            </p>
            <p className="vc-designer-preview-card-meta">
              {connected
                ? 'Aperçu relié au serveur VerseCast.'
                : 'Reconnexion WebSocket en cours…'}
            </p>
          </PreviewInfoCard>
        </div>
      </section>
    </aside>
  )
}
