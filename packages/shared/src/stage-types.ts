import type { MotionProfileId } from './canvas-motion.js'
import type { SongProgram } from './song-types.js'
import type { StageScreen } from './stage-screen.js'
import type { DisplayState, DisplayTransition, ThemeConfig, VersePayload } from './types.js'

export const DEFAULT_STAGE_ID = 'main'
export const STREAM_STAGE_ID = 'stream'
export const MAX_STAGES = 12

export interface StageContentOverride {
  translation?: string | null
  dual?: boolean | null
  secondaryTranslation?: string | null
  layout?: 'single' | 'dual' | 'inherit'
  /** `hide` : cette sortie n'affiche pas les versets. */
  verses?: 'show' | 'hide'
  /** Ce que cette sortie montre d'un chant ; `program` ou absent : le choix de l'opérateur. */
  songs?: 'program' | SongContentMode
  /** Lignes d'un chant montrées ensemble ; 0 = le bloc entier, `null` ou absent : découpage du chant. */
  songLines?: number | null
}

export type SongContentMode = 'lyrics' | 'both' | 'translation' | 'hide'

export type StageRole = 'public' | 'scene' | 'horloge'

/** `themeId` : thème donné à une sortie de ce type quand on la crée. */
export const STAGE_ROLES: ReadonlyArray<{ id: StageRole; label: string; description: string; themeId: string }> = [
  { id: 'public', label: 'Public', description: 'Écran de la salle, OBS', themeId: 'default' },
  { id: 'scene', label: 'Retour scène', description: 'Texte et suite, même en écran noir', themeId: 'retour-scene' },
  { id: 'horloge', label: 'Horloge', description: 'Heure et minuteur seulement', themeId: 'horloge' },
]

export const stageRole = (stage: Pick<StageConfig, 'role'> | null | undefined) =>
  STAGE_ROLES.find((role) => role.id === stage?.role) ?? STAGE_ROLES[0]!

export interface StageOutputConfig {
  transparent: boolean
  /** Animations jouées ; `null` ou absent : « OBS » si la sortie est transparente, sinon « Écran ». */
  motion?: MotionProfileId | null
  width: number
  height: number
}

export const motionProfileOf = (output: Pick<StageOutputConfig, 'motion' | 'transparent'>, transparent = output.transparent): MotionProfileId =>
  output.motion ?? (transparent ? 'obs' : 'screen')

export interface StageNdiConfig {
  enabled: boolean
  sourceName: string
}

export interface StageElectronConfig {
  openOnStart: boolean
  /** Écrans physiques où cette sortie est projetée, même débranchés. */
  displayIds?: string[]
  /** Derniers écrans validés par l'opérateur, pour « Reprendre » ; un arrêt ne les efface pas. */
  lastDisplayIds?: string[]
}

export interface StageConfig {
  id: string
  name: string
  /** Absent : écran public. */
  role?: StageRole
  enabled: boolean
  themeId: string
  themeOverrides?: Partial<ThemeConfig>
  /** Thème auquel ces réglages sont liés ; absent : le thème actuel de la sortie. */
  themeOverridesFor?: string
  contentOverride?: StageContentOverride
  screen?: StageScreen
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
  card?: import('./slide-card.js').SlideCard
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
        displayIds: [],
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
        displayIds: [],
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

export function resolveSongContent(dual: boolean, override?: StageContentOverride): SongContentMode {
  const own = override?.songs
  return own && own !== 'program' ? own : (override?.dual ?? dual) ? 'both' : 'lyrics'
}

/** Choisit les textes à montrer parmi [paroles, traduction]. Sans traduction, les paroles restent. */
export function selectSongVerses(
  [lyrics, translation]: VersePayload[],
  mode: SongContentMode,
): { verses: VersePayload[]; layout: 'single' | 'dual' } {
  if (!lyrics || mode === 'hide') return { verses: [], layout: 'single' }
  if (!translation || mode === 'lyrics') return { verses: [lyrics], layout: 'single' }
  if (mode === 'translation') return { verses: [{ ...lyrics, text: translation.text }], layout: 'single' }
  return { verses: [lyrics, translation], layout: 'dual' }
}
