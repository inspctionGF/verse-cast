import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { ThemeConfig, ThemeDraft, ThemePreset } from '@verse-cast/shared'
import { DesktopTitleBar } from '../components/DesktopTitleBar'
import { DesignerPreviewPanel } from '../components/DesignerPreviewPanel'
import { TransportBar } from '../components/regie/TransportBar'
import { ThemeEditorPanel } from '../components/ThemeEditorPanel'
import { useDesignerPreview } from '../hooks/useDesignerPreview'
import { useDisplayState } from '../hooks/useDisplayState'
import { useIntegratedTitleBar } from '../hooks/useVerseCastDesktop'
import { useStageActions } from '../hooks/useStages'
import { DesignerThemeProvider } from '../contexts/DesignerThemeContext'
import { fetchThemes, toggleBlackMode } from '../lib/api'

export function DesignerPage() {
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

  function handleToggleBlack() {
    toggleBlackMode().catch(console.error)
  }

  const stageLabel = preview.activePreviewStage?.name ?? 'principale'

  return (
    <div className={`vc-designer-page${integratedTitleBar ? ' vc-designer-page-with-titlebar' : ''}`}>
      <div className="vc-designer-page-ambient" aria-hidden="true" />
      <div className="vc-designer-page-grain" aria-hidden="true" />

      {integratedTitleBar ? <DesktopTitleBar /> : null}

      <TransportBar space="design" black={state.mode === 'black'} onToggleBlack={handleToggleBlack}>
        <h1 className="rg-design-title">
          Thème de la sortie <strong>{stageLabel}</strong>
        </h1>
      </TransportBar>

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
