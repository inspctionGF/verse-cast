import { useMemo } from 'react'
import type { DisplayState, StageConfig, StageDisplayState, ThemeConfig } from '@verse-cast/shared'
import { buildDesignerPreviewState, mergeDesignerPreviewTheme } from '@verse-cast/shared'

interface UseDesignerPreviewOptions {
  state: DisplayState
  stageStates: Record<string, StageDisplayState>
  stages: StageConfig[]
  previewStageId?: string
  editorTheme?: ThemeConfig | null
  transitionPreviewAlternate?: boolean
}

export function useDesignerPreview({
  state,
  stageStates,
  stages,
  previewStageId,
  editorTheme = null,
  transitionPreviewAlternate = false,
}: UseDesignerPreviewOptions) {
  const activePreviewStageId = previewStageId ?? stages[0]?.id
  const activePreviewStage = stages.find((stage) => stage.id === activePreviewStageId)
  const tabStageState = activePreviewStageId ? stageStates[activePreviewStageId] : null
  const baseState = tabStageState ?? state

  const previewState = useMemo(() => {
    const mergedTheme = mergeDesignerPreviewTheme(baseState.theme, editorTheme)
    return buildDesignerPreviewState(baseState, mergedTheme, {
      alternateSample: transitionPreviewAlternate,
    })
  }, [baseState, editorTheme, transitionPreviewAlternate])

  const forceTransparent = Boolean(
    editorTheme?.outputTransparent ?? previewState.theme?.outputTransparent,
  )

  const hasLiveContent = baseState.mode === 'verse' && baseState.verses.length > 0
  const modeLabel = hasLiveContent
    ? baseState.verses[0]?.reference ?? 'À l\'antenne'
    : 'Exemple'
  const isLive = hasLiveContent

  return {
    activePreviewStageId,
    activePreviewStage,
    tabStageState,
    previewState,
    forceTransparent,
    modeLabel,
    isLive,
  }
}
