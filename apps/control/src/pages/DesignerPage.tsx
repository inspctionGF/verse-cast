import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Palette, Sparkles } from 'lucide-react'
import type { ThemeConfig, ThemeDraft, ThemePreset } from '@verse-cast/shared'
import { DesktopTitleBar } from '../components/DesktopTitleBar'
import { DesignerPreviewPanel } from '../components/DesignerPreviewPanel'
import { ThemeEditorPanel } from '../components/ThemeEditorPanel'
import { useDesignerPreview } from '../hooks/useDesignerPreview'
import { useDisplayState } from '../hooks/useDisplayState'
import { useIntegratedTitleBar } from '../hooks/useVerseCastDesktop'
import { useStageActions } from '../hooks/useStages'
import { DesignerThemeProvider } from '../contexts/DesignerThemeContext'
import { fetchThemes } from '../lib/api'

export function DesignerPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const integratedTitleBar = useIntegratedTitleBar()
  const {
    state,
    connected,
    registry,
    stageStates,
    previewStageId,
    refreshStages,
  } = useDisplayState('control')
  const stages = registry?.stages ?? []
  const { setPreview } = useStageActions(refreshStages)

  const [themePresets, setThemePresets] = useState<ThemePreset[]>([])
  const [activeThemeId, setActiveThemeId] = useState('default')
  const [themeDraft, setThemeDraft] = useState<ThemeDraft | null>(null)
  const [editorTheme, setEditorTheme] = useState<ThemeConfig | null>(null)
  const [transitionPreviewAlternate, setTransitionPreviewAlternate] = useState(false)

  const stageParam = searchParams.get('stage')

  useEffect(() => {
    fetchThemes()
      .then((data) => {
        setThemePresets(data.presets)
        setActiveThemeId(data.activeThemeId)
        setThemeDraft(data.themeDraft ?? null)
      })
      .catch(console.error)
  }, [])

  useEffect(() => {
    if (!stageParam) return
    if (previewStageId === stageParam) return
    if (!stages.some((stage) => stage.id === stageParam)) return
    void setPreview(stageParam)
  }, [stageParam, previewStageId, stages, setPreview])

  const preview = useDesignerPreview({
    state,
    stageStates,
    stages,
    previewStageId,
    editorTheme,
    transitionPreviewAlternate,
  })

  async function reloadThemes() {
    const data = await fetchThemes()
    setThemePresets(data.presets)
    setActiveThemeId(data.activeThemeId)
    setThemeDraft(data.themeDraft ?? null)
  }

  function handleSelectStage(stageId: string) {
    if (previewStageId !== stageId) {
      void setPreview(stageId)
    }
    const params = new URLSearchParams(searchParams)
    params.set('stage', stageId)
    setSearchParams(params, { replace: true })
  }

  function handleBackToDeck() {
    setEditorTheme(null)
    navigate('/')
  }

  const stageLabel = preview.activePreviewStage?.name ?? 'Stage principal'

  return (
    <div className={`vc-designer-page${integratedTitleBar ? ' vc-designer-page-with-titlebar' : ''}`}>
      <div className="vc-designer-page-ambient" aria-hidden="true" />
      <div className="vc-designer-page-grain" aria-hidden="true" />

      {integratedTitleBar ? <DesktopTitleBar /> : null}

      <header className="vc-designer-page-nav">
        <div className="vc-designer-page-nav-shell">
          <button
            type="button"
            className="vc-btn vc-btn-ghost vc-designer-page-back text-xs"
            onClick={handleBackToDeck}
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            Retour au deck
          </button>

          <div className="vc-designer-page-nav-brand">
            <div className="vc-designer-page-nav-icon" aria-hidden="true">
              <Palette className="h-4 w-4" strokeWidth={2} />
            </div>
            <div className="vc-designer-page-nav-copy">
              <h1 className="vc-designer-page-nav-title">Studio Designer</h1>
              <p className="vc-designer-page-nav-subtitle">
                Position, police, fond, ombres et transition — un panneau à la fois.
              </p>
            </div>
          </div>

          <div className="vc-designer-page-nav-meta">
            <span className="vc-designer-page-stage-pill">
              <Sparkles className="h-3 w-3 shrink-0" strokeWidth={2} aria-hidden="true" />
              {stageLabel}
            </span>
          </div>
        </div>
      </header>

      <main className="vc-designer-page-body">
        <DesignerThemeProvider previewTheme={editorTheme} setPreviewTheme={setEditorTheme}>
          <DesignerPreviewPanel
            previewState={preview.previewState}
            forceTransparent={preview.forceTransparent}
            connected={connected}
            stages={stages}
            activePreviewStageId={preview.activePreviewStageId}
            modeLabel={preview.modeLabel}
            isLive={preview.isLive}
            onSelectStage={handleSelectStage}
          />

          <ThemeEditorPanel
            presets={themePresets}
            activeThemeId={activeThemeId}
            themeDraft={themeDraft}
            previewStageId={preview.activePreviewStageId}
            previewStageName={preview.activePreviewStage?.name}
            previewStageThemeId={preview.activePreviewStage?.themeId}
            previewStageRuntimeTheme={preview.tabStageState?.theme ?? null}
            onSaved={async () => {
              await reloadThemes()
              await refreshStages()
            }}
            onDraftChange={setEditorTheme}
            onPreviewTransition={() => setTransitionPreviewAlternate((value) => !value)}
          />
        </DesignerThemeProvider>
      </main>
    </div>
  )
}
