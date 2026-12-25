import type { SongProgram } from './song-types.js'
import type { DisplayState, DisplayTransition, ThemeConfig } from './types.js'

export const DEFAULT_STAGE_ID = 'main'
export const STREAM_STAGE_ID = 'stream'
export const MAX_STAGES = 4

export interface StageContentOverride {
  translation?: string | null
  dual?: boolean | null
  secondaryTranslation?: string | null
  layout?: 'single' | 'dual' | 'inherit'
}

export interface StageOutputConfig {
  transparent: boolean
  width: number
  height: number
}

export interface StageNdiConfig {
  enabled: boolean
  sourceName: string
}

export interface StageElectronConfig {
  openOnStart: boolean
  displayId?: string | null
}

export interface StageConfig {
  id: string
  name: string
  enabled: boolean
  themeId: string
  themeOverrides?: Partial<ThemeConfig>
  /** Thème auquel ces réglages sont liés ; absent : le thème actuel de la sortie. */
  themeOverridesFor?: string
  contentOverride?: StageContentOverride
  output: StageOutputConfig
  ndi: StageNdiConfig
  electron?: StageElectronConfig
}

export interface StageRegistry {
  stages: StageConfig[]
  previewStageId: string
  liveStageIds: string[]
}

export interface StageThemeDraft {
  stageId: string
  themeId: string
  theme: ThemeConfig
  updatedAt: string
  /** `false` : visible seulement dans Design. Absent : ancien brouillon, déjà à l'antenne. */
  live?: boolean
}

export interface StageDisplayState extends DisplayState {
  stageId: string
}

export interface ProgramState {
  mode: 'verse' | 'black' | 'empty'
  reference: string | null
  translation: string
  dual: boolean
  secondaryTranslation?: string
  song?: SongProgram
  transition?: DisplayTransition
}

export interface StageNetworkEndpoints {
  id: string
  name: string
  outputUrl: string
  outputTransparentUrl: string
  monitorUrl: string
}

export interface StagesRuntimeResponse {
  registry: StageRegistry
  states: StageDisplayState[]
  program: ProgramState
}

export function createDefaultProgramState(): ProgramState {
  return {
    mode: 'empty',
    reference: null,
    translation: 'LSG',
    dual: false,
  }
}

export function createDefaultStageRegistry(activeThemeId = 'default'): StageRegistry {
  return {
    stages: createDefaultStages(activeThemeId),
    previewStageId: DEFAULT_STAGE_ID,
    liveStageIds: [DEFAULT_STAGE_ID, STREAM_STAGE_ID],
  }
}

export function createDefaultStages(activeThemeId = 'default'): StageConfig[] {
  return [
    {
      id: DEFAULT_STAGE_ID,
      name: 'Grand écran',
      enabled: true,
      themeId: activeThemeId,
      output: {
        transparent: false,
        width: 1920,
        height: 1080,
      },
      ndi: {
        enabled: true,
        sourceName: 'VerseCast-Main',
      },
      electron: {
        openOnStart: false,
        displayId: null,
      },
    },
    {
      id: STREAM_STAGE_ID,
      name: 'OBS / Stream',
      enabled: true,
      themeId: activeThemeId,
      themeOverrides: {
        outputTransparent: true,
        backgroundColor: '#00000000',
      },
      output: {
        transparent: true,
        width: 1920,
        height: 1080,
      },
      ndi: {
        enabled: true,
        sourceName: 'VerseCast-LowerThird',
      },
      electron: {
        openOnStart: false,
        displayId: null,
      },
    },
  ]
}

export function buildStageOutputUrl(baseOutputUrl: string, stageId: string, transparent = false): string {
  const trimmed = baseOutputUrl.trim()
  const isAbsolute = /^https?:\/\//i.test(trimmed)
  const url = new URL(trimmed, 'http://localhost')
  url.searchParams.set('stage', stageId)
  if (transparent) {
    url.searchParams.set('transparent', '1')
  }
  if (isAbsolute) {
    return url.href
  }
  return `${url.pathname}${url.search}`
}

export function buildStageMonitorUrl(baseMonitorUrl: string, stageId: string): string {
  const url = new URL(baseMonitorUrl, 'http://localhost')
  url.searchParams.set('stage', stageId)
  return `${url.pathname}${url.search}`
}

export function resolveStageContentOverride(
  program: ProgramState,
  override?: StageContentOverride,
): { translation: string; dual: boolean; secondaryTranslation?: string; layout: 'single' | 'dual' } {
  const translation = override?.translation ?? program.translation
  const dual = override?.dual ?? program.dual
  const secondaryTranslation = override?.secondaryTranslation ?? program.secondaryTranslation
  const layoutOverride = override?.layout ?? 'inherit'

  if (layoutOverride === 'single') {
    return { translation, dual: false, secondaryTranslation, layout: 'single' }
  }
  if (layoutOverride === 'dual') {
    return { translation, dual: true, secondaryTranslation, layout: 'dual' }
  }

  return {
    translation,
    dual,
    secondaryTranslation,
    layout: dual && secondaryTranslation ? 'dual' : 'single',
  }
}
