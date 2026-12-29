import { songLimitsOf, type SongLimits } from '@verse-cast/shared'
import type { ProgramState, StageConfig, StageRegistry, StageRole, StageThemeDraft, ThemeConfig } from '@verse-cast/shared'
import {
  DEFAULT_STAGE_ID,
  DEFAULT_THEME,
  MAX_STAGES,
  STAGE_ROLES,
  createDefaultStageRegistry,
  createDefaultStages,
  getThemePreset,
  normalizeThemeConfig,
  screenForTheme,
} from '@verse-cast/shared'
import { readSettingsFile, writeSettingsFile } from './file.js'
import { listThemePresets } from './themes.js'

function readSettings() {
  return readSettingsFile()
}

function writeSettings(settings: ReturnType<typeof readSettingsFile>): void {
  writeSettingsFile(settings)
}

export function getStageRegistry(): StageRegistry {
  const settings = readSettings()
  if (settings.stages && settings.stages.length > 0) {
    return {
      stages: settings.stages,
      previewStageId: settings.previewStageId ?? settings.stages[0]!.id,
      liveStageIds:
        settings.liveStageIds ??
        settings.stages.filter((stage) => stage.enabled).map((stage) => stage.id),
    }
  }
  const registry = createDefaultStageRegistry(settings.activeThemeId)
  writeSettings({
    ...settings,
    stages: registry.stages,
    previewStageId: registry.previewStageId,
    liveStageIds: registry.liveStageIds,
  })
  return registry
}

export function getStageById(stageId: string): StageConfig | null {
  const registry = getStageRegistry()
  return registry.stages.find((stage) => stage.id === stageId) ?? null
}

export function saveStageRegistry(registry: StageRegistry): StageRegistry {
  validateStageRegistry(registry)
  const settings = readSettings()
  writeSettings({
    ...settings,
    stages: registry.stages,
    previewStageId: registry.previewStageId,
    liveStageIds: registry.liveStageIds,
  })
  const [before, after] = [knownLimits, getSongLimits()]
  knownLimits = after
  if (JSON.stringify(before) !== JSON.stringify(after)) limitsListener?.(before, after)
  return registry
}

let limitsListener: ((before: SongLimits, after: SongLimits) => void) | null = null
let knownLimits: SongLimits = []

export const getSongLimits = (): SongLimits => songLimitsOf(getStageRegistry())

/** Prévenu quand le découpage des chants change : les diapositives déjà désignées sont à retrouver. */
export function onSongLimitsChange(listener: NonNullable<typeof limitsListener>): void {
  limitsListener = listener
  knownLimits = getSongLimits()
}

function validateStageRegistry(registry: StageRegistry): void {
  if (registry.stages.length === 0) {
    throw new Error('Au moins une sortie est requise.')
  }
  if (registry.stages.length > MAX_STAGES) {
    throw new Error(`Maximum ${MAX_STAGES} sorties autorisées.`)
  }
  const ndiNames = new Set<string>()
  for (const stage of registry.stages) {
    if (ndiNames.has(stage.ndi.sourceName)) {
      throw new Error(`Nom NDI dupliqué : ${stage.ndi.sourceName}`)
    }
    ndiNames.add(stage.ndi.sourceName)
  }
  if (!registry.stages.some((stage) => stage.id === registry.previewStageId)) {
    throw new Error('Sortie de prévisualisation introuvable.')
  }
  for (const stageId of registry.liveStageIds) {
    if (!registry.stages.some((stage) => stage.id === stageId)) {
      throw new Error(`Sortie active introuvable : ${stageId}`)
    }
  }
}

function freeNdiName(base: string, stages: StageConfig[]): string {
  const taken = new Set(stages.map((stage) => stage.ndi.sourceName.toLowerCase()))
  let name = base
  for (let index = 2; taken.has(name.toLowerCase()); index += 1) name = `${base}-${index}`
  return name
}

export function createStage(name: string, templateStageId?: string, role: StageRole = 'public'): StageConfig {
  const registry = getStageRegistry()
  if (registry.stages.length >= MAX_STAGES) {
    throw new Error(`Maximum ${MAX_STAGES} sorties autorisées.`)
  }

  const template =
    (templateStageId ? registry.stages.find((stage) => stage.id === templateStageId) : null) ??
    registry.stages[0] ??
    createDefaultStages()[0]!

  const id = `stage-${Date.now()}`
  const fresh = createDefaultStages()[0]!
  const stage: StageConfig =
    role === 'public'
      ? {
          ...structuredClone(template),
          role,
          ndi: { ...template.ndi, sourceName: `VerseCast-${id.slice(-6)}` },
        }
      : {
          ...fresh,
          role,
          themeId: STAGE_ROLES.find((item) => item.id === role)!.themeId,
          ndi: { enabled: false, sourceName: freeNdiName(role === 'scene' ? 'VerseCast-Scene' : 'VerseCast-Horloge', registry.stages) },
        }
  stage.id = id
  stage.name = name.trim() || 'Nouvelle sortie'
  // Deux sorties ne doivent pas se disputer le même projecteur.
  stage.electron = { openOnStart: false, displayIds: [] }

  registry.stages.push(stage)
  if (stage.enabled) {
    registry.liveStageIds = [...registry.liveStageIds, stage.id]
  }
  saveStageRegistry(registry)
  return stage
}

export type StageConfigPatch = Partial<Omit<StageConfig, 'id' | 'output' | 'ndi' | 'electron'>> & {
  output?: Partial<StageConfig['output']>
  ndi?: Partial<StageConfig['ndi']>
  electron?: Partial<StageConfig['electron']>
}

type ThemeOverrides = Pick<StageConfig, 'themeOverrides' | 'themeOverridesFor'>

/** Réglages propres à la sortie pour ce thème. La transparence vaut pour tous. */
function overridesForTheme(stage: StageConfig, themeId: string): StageConfig['themeOverrides'] {
  if ((stage.themeOverridesFor ?? stage.themeId) === themeId) return stage.themeOverrides
  const outputTransparent = stage.themeOverrides?.outputTransparent
  return outputTransparent === undefined ? undefined : { outputTransparent }
}

/** Un fond choisi pour une sortie reste lié à son thème : il s'efface avec un autre et revient avec lui. */
function nextThemeOverrides(current: StageConfig, patch: StageConfigPatch): ThemeOverrides {
  if (patch.themeOverrides) {
    return {
      themeOverrides: { ...overridesForTheme(current, patch.themeId ?? current.themeId), ...patch.themeOverrides },
      themeOverridesFor: undefined,
    }
  }
  const changes = patch.themeId !== undefined && patch.themeId !== current.themeId
  return {
    themeOverrides: current.themeOverrides,
    themeOverridesFor: current.themeOverridesFor ?? (changes && current.themeOverrides ? current.themeId : undefined),
  }
}

/** L'interrupteur « Fond transparent » l'emporte sur la transparence écrite dans les réglages d'origine de la sortie. */
function followTransparency(overrides: StageConfig['themeOverrides'], transparent: boolean | undefined): StageConfig['themeOverrides'] {
  if (transparent === undefined || overrides?.outputTransparent === undefined) return overrides
  const { backgroundColor, ...rest } = overrides
  const keepColor = backgroundColor !== undefined && (transparent || backgroundColor !== '#00000000')
  return { ...rest, ...(keepColor ? { backgroundColor } : {}), outputTransparent: transparent }
}

export function updateStage(stageId: string, patch: StageConfigPatch): StageConfig | null {
  const registry = getStageRegistry()
  const index = registry.stages.findIndex((stage) => stage.id === stageId)
  if (index === -1) return null

  const current = registry.stages[index]!
  const claimed = patch.electron?.displayIds && [...new Set(patch.electron.displayIds)]
  const remembered = patch.electron?.lastDisplayIds && [...new Set(patch.electron.lastDisplayIds)]
  const next: StageConfig = {
    ...current,
    ...patch,
    screen: patch.screen ?? (patch.themeId !== undefined && current.screen ? screenForTheme(current.screen) : current.screen),
    id: current.id,
    output: { ...current.output, ...patch.output },
    ndi: { ...current.ndi, ...patch.ndi },
    electron: {
      openOnStart: current.electron?.openOnStart ?? false,
      displayIds: [],
      ...current.electron,
      ...patch.electron,
      ...(claimed && { displayIds: claimed }),
      ...(remembered && { lastDisplayIds: remembered }),
    },
    contentOverride: patch.contentOverride ?? current.contentOverride,
    ...nextThemeOverrides(current, patch),
  }

  next.themeOverrides = followTransparency(next.themeOverrides, patch.output?.transparent)

  registry.stages[index] = next
  // Un écran ne montre qu'une sortie : la nouvelle le retire à celle qui l'occupait.
  for (const stage of registry.stages) {
    if (stage === next || !stage.electron) continue
    const { displayIds, lastDisplayIds } = stage.electron
    if (claimed && displayIds) stage.electron.displayIds = displayIds.filter((id) => !claimed.includes(id))
    if (remembered && lastDisplayIds) stage.electron.lastDisplayIds = lastDisplayIds.filter((id) => !remembered.includes(id))
  }

  if (next.enabled && !registry.liveStageIds.includes(next.id)) {
    registry.liveStageIds.push(next.id)
  }
  if (!next.enabled) {
    registry.liveStageIds = registry.liveStageIds.filter((id) => id !== next.id)
  }

  validateStageRegistry(registry)
  saveStageRegistry(registry)
  return next
}

export function deleteStage(stageId: string): boolean {
  const registry = getStageRegistry()
  if (registry.stages.length <= 1) {
    throw new Error('Impossible de supprimer la dernière sortie.')
  }

  registry.stages = registry.stages.filter((stage) => stage.id !== stageId)
  registry.liveStageIds = registry.liveStageIds.filter((id) => id !== stageId)
  if (registry.previewStageId === stageId) {
    registry.previewStageId = registry.stages[0]!.id
  }

  const settings = readSettings()
  if (settings.stageThemeDrafts?.length) {
    settings.stageThemeDrafts = settings.stageThemeDrafts.filter((draft) => draft.stageId !== stageId)
    writeSettings(settings)
  }

  saveStageRegistry(registry)
  return true
}

export function reorderStages(stageIds: string[]): StageConfig[] {
  const registry = getStageRegistry()
  if (stageIds.length !== registry.stages.length) {
    throw new Error('Ordre des sorties invalide.')
  }
  const byId = new Map(registry.stages.map((stage) => [stage.id, stage]))
  registry.stages = stageIds.map((id) => {
    const stage = byId.get(id)
    if (!stage) throw new Error(`Sortie introuvable : ${id}`)
    return stage
  })
  saveStageRegistry(registry)
  return registry.stages
}

export function setPreviewStageId(stageId: string): StageRegistry {
  const registry = getStageRegistry()
  if (!registry.stages.some((stage) => stage.id === stageId)) {
    throw new Error('Sortie introuvable.')
  }
  registry.previewStageId = stageId
  return saveStageRegistry(registry)
}

export function setLiveStageIds(stageIds: string[]): StageRegistry {
  const registry = getStageRegistry()
  registry.liveStageIds = stageIds
  validateStageRegistry(registry)
  return saveStageRegistry(registry)
}

/** `editing` : inclut un brouillon que Design garde hors antenne. */
export function getStageTheme(
  stageId: string,
  themeIdOverride?: string,
  { editing = false }: { editing?: boolean } = {},
): ThemeConfig {
  const stage = getStageById(stageId)
  if (!stage) {
    return { ...DEFAULT_THEME }
  }

  const themeId = themeIdOverride ?? stage.themeId
  const draft = getStageThemeDraft(stageId, themeId)
  const preset = getThemePreset(themeId) ?? listThemePresets().find((item) => item.id === themeId)
  const overrides = overridesForTheme(stage, themeId)
  const saved = { ...DEFAULT_THEME, ...preset?.theme, ...overrides }
  if (!draft || (!editing && draft.live === false)) return normalizeThemeConfig(saved)

  const outputTransparent = overrides?.outputTransparent ?? (stage.output.transparent || undefined)
  return normalizeThemeConfig({
    ...saved,
    ...draft.theme,
    ...(outputTransparent === undefined ? {} : { outputTransparent }),
  })
}

export function getStageThemeDraft(
  stageId: string,
  themeId?: string,
): StageThemeDraft | null {
  const stage = getStageById(stageId)
  if (!stage) return null
  const activeThemeId = themeId ?? stage.themeId
  const settings = readSettings()
  return (
    settings.stageThemeDrafts?.find(
      (item) => item.stageId === stageId && item.themeId === activeThemeId,
    ) ?? null
  )
}

export function saveStageThemeDraft(
  stageId: string,
  themeId: string,
  theme: ThemeConfig,
  live = true,
): StageThemeDraft {
  const settings = readSettings()
  const draft: StageThemeDraft = {
    stageId,
    themeId,
    theme: { ...DEFAULT_THEME, ...theme },
    updatedAt: new Date().toISOString(),
    live,
  }
  const drafts = settings.stageThemeDrafts ?? []
  settings.stageThemeDrafts = [
    ...drafts.filter((item) => !(item.stageId === stageId && item.themeId === themeId)),
    draft,
  ]
  writeSettings(settings)
  return draft
}

export function clearStageThemeDraft(stageId: string, themeId?: string): void {
  const settings = readSettings()
  if (!settings.stageThemeDrafts?.length) return
  settings.stageThemeDrafts = settings.stageThemeDrafts.filter((draft) => {
    if (draft.stageId !== stageId) return true
    if (themeId && draft.themeId !== themeId) return true
    return false
  })
  writeSettings(settings)
}

/** Applique un thème qui vient d'être enregistré : il contient déjà les réglages propres à la sortie. */
export function applyStageThemeSave(stageId: string, themeId: string): StageConfig | null {
  const before = getStageById(stageId)
  const stage = setStageThemeId(stageId, themeId)
  if (!stage || before?.themeId !== themeId || (stage.themeOverridesFor ?? themeId) !== themeId) return stage

  const registry = getStageRegistry()
  const outputTransparent = stage.themeOverrides?.outputTransparent
  const saved: StageConfig = {
    ...stage,
    themeOverrides: outputTransparent === undefined ? undefined : { outputTransparent },
    themeOverridesFor: undefined,
  }
  saveStageRegistry({ ...registry, stages: registry.stages.map((item) => (item.id === stageId ? saved : item)) })
  return saved
}

export function setStageThemeId(stageId: string, themeId: string): StageConfig | null {
  if (!listThemePresets().some((item) => item.id === themeId)) return null
  clearStageThemeDraft(stageId)
  return updateStage(stageId, { themeId })
}

export function getPreviewStageId(): string {
  return getStageRegistry().previewStageId || DEFAULT_STAGE_ID
}

export function getLiveStageIds(): string[] {
  return getStageRegistry().liveStageIds
}

export function resolveTargetStageIds(stageIds?: string[]): string[] {
  const registry = getStageRegistry()
  if (stageIds && stageIds.length > 0) {
    return stageIds.filter((id) => registry.stages.some((stage) => stage.id === id))
  }
  return registry.liveStageIds.filter((id) => {
    const stage = registry.stages.find((item) => item.id === id)
    return stage?.enabled ?? false
  })
}
