import type { ProgramState, StageConfig, StageRegistry, StageThemeDraft, ThemeConfig } from '@verse-cast/shared'
import {
  DEFAULT_STAGE_ID,
  DEFAULT_THEME,
  MAX_STAGES,
  createDefaultStageRegistry,
  createDefaultStages,
  getThemePreset,
  normalizeThemeConfig,
  pickStageBackgroundOverrides,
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
  return registry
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

export function createStage(name: string, templateStageId?: string): StageConfig {
  const registry = getStageRegistry()
  if (registry.stages.length >= MAX_STAGES) {
    throw new Error(`Maximum ${MAX_STAGES} sorties autorisées.`)
  }

  const template =
    (templateStageId ? registry.stages.find((stage) => stage.id === templateStageId) : null) ??
    registry.stages[0] ??
    createDefaultStages()[0]!

  const id = `stage-${Date.now()}`
  const stage: StageConfig = {
    ...structuredClone(template),
    id,
    name: name.trim() || 'Nouvelle sortie',
    ndi: {
      ...template.ndi,
      sourceName: `VerseCast-${id.slice(-6)}`,
    },
  }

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

export function updateStage(stageId: string, patch: StageConfigPatch): StageConfig | null {
  const registry = getStageRegistry()
  const index = registry.stages.findIndex((stage) => stage.id === stageId)
  if (index === -1) return null

  const current = registry.stages[index]!
  const next: StageConfig = {
    ...current,
    ...patch,
    id: current.id,
    output: { ...current.output, ...patch.output },
    ndi: { ...current.ndi, ...patch.ndi },
    electron: {
      openOnStart: current.electron?.openOnStart ?? false,
      displayId: current.electron?.displayId ?? null,
      ...current.electron,
      ...patch.electron,
    },
    contentOverride: patch.contentOverride ?? current.contentOverride,
    themeOverrides: patch.themeOverrides
      ? { ...current.themeOverrides, ...patch.themeOverrides }
      : current.themeOverrides,
  }

  registry.stages[index] = next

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

export function getStageTheme(stageId: string, themeIdOverride?: string): ThemeConfig {
  const stage = getStageById(stageId)
  if (!stage) {
    return { ...DEFAULT_THEME }
  }

  const themeId = themeIdOverride ?? stage.themeId
  const settings = readSettings()
  const draft = settings.stageThemeDrafts?.find(
    (item) => item.stageId === stageId && item.themeId === themeId,
  )

  const presets = listThemePresets()
  const preset =
    getThemePreset(themeId) ?? presets.find((item) => item.id === themeId)
  const presetTheme = preset?.theme ?? {}

  if (draft) {
    const outputTransparentOverride =
      stage.themeOverrides?.outputTransparent !== undefined
        ? { outputTransparent: stage.themeOverrides.outputTransparent }
        : stage.output.transparent
          ? { outputTransparent: true }
          : {}

    return normalizeThemeConfig({
      ...DEFAULT_THEME,
      ...presetTheme,
      ...stage.themeOverrides,
      ...draft.theme,
      ...outputTransparentOverride,
    })
  }

  return normalizeThemeConfig({
    ...DEFAULT_THEME,
    ...presetTheme,
    ...stage.themeOverrides,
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
): StageThemeDraft {
  const settings = readSettings()
  const draft: StageThemeDraft = {
    stageId,
    themeId,
    theme: { ...DEFAULT_THEME, ...theme },
    updatedAt: new Date().toISOString(),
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

export function applyStageThemeSave(
  stageId: string,
  themeId: string,
  theme?: ThemeConfig,
): StageConfig | null {
  const presets = listThemePresets()
  if (!presets.some((item) => item.id === themeId)) return null

  clearStageThemeDraft(stageId)

  const patch: StageConfigPatch = { themeId }
  if (theme) {
    patch.themeOverrides = pickStageBackgroundOverrides(normalizeThemeConfig(theme))
  }

  return updateStage(stageId, patch)
}

export function setStageThemeId(stageId: string, themeId: string): StageConfig | null {
  return applyStageThemeSave(stageId, themeId)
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
