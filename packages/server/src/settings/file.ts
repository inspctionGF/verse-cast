import { mkdirSync, readFileSync, writeFileSync, existsSync, renameSync, unlinkSync } from 'node:fs'
import { dirname } from 'node:path'
import type { MediaSourceId, ObsConnection, OscSettings, ThemeDraft, ThemePreset } from '@verse-cast/shared'
import {
  DEFAULT_APP_PREFERENCES,
  createDefaultStageRegistry,
  type StageConfig,
  type StageRegistry,
  type StageThemeDraft,
} from '@verse-cast/shared'
import { getSettingsPath } from '../paths.js'

export interface SettingsFile {
  customThemes: ThemePreset[]
  activeThemeId: string
  themeDraft?: ThemeDraft | null
  ndiAutoStart?: boolean
  ndiEnabled?: boolean
  companionEnabled?: boolean
  companionPinHash?: string
  companionPinSalt?: string
  stages?: StageConfig[]
  previewStageId?: string
  liveStageIds?: string[]
  stageThemeDrafts?: StageThemeDraft[]
  /** Clés des sites de médias, propres à l'église. */
  mediaKeys?: Partial<Record<MediaSourceId, string>>
  osc?: OscSettings
  obs?: ObsConnection
}

export function readSettingsFile(): SettingsFile {
  const settingsPath = getSettingsPath()
  if (!existsSync(settingsPath)) {
    return {
      customThemes: [],
      activeThemeId: 'default',
      themeDraft: null,
      ndiAutoStart: DEFAULT_APP_PREFERENCES.ndiAutoStart,
      ndiEnabled: DEFAULT_APP_PREFERENCES.ndiEnabled,
      ...createDefaultStageRegistry('default'),
      stageThemeDrafts: [],
    }
  }
  try {
    const parsed = JSON.parse(readFileSync(settingsPath, 'utf8')) as SettingsFile
    const registry = migrateStageRegistry(parsed)
    return {
      customThemes: parsed.customThemes ?? [],
      activeThemeId: parsed.activeThemeId ?? 'default',
      themeDraft: parsed.themeDraft ?? null,
      ndiAutoStart: parsed.ndiAutoStart ?? DEFAULT_APP_PREFERENCES.ndiAutoStart,
      ndiEnabled: parsed.ndiEnabled ?? DEFAULT_APP_PREFERENCES.ndiEnabled,
      companionEnabled: parsed.companionEnabled,
      companionPinHash: parsed.companionPinHash,
      companionPinSalt: parsed.companionPinSalt,
      stages: registry.stages,
      previewStageId: registry.previewStageId,
      liveStageIds: registry.liveStageIds,
      stageThemeDrafts: parsed.stageThemeDrafts ?? [],
      mediaKeys: parsed.mediaKeys,
      osc: parsed.osc,
      obs: parsed.obs,
    }
  } catch {
    return {
      customThemes: [],
      activeThemeId: 'default',
      themeDraft: null,
      ndiAutoStart: DEFAULT_APP_PREFERENCES.ndiAutoStart,
      ndiEnabled: DEFAULT_APP_PREFERENCES.ndiEnabled,
      ...createDefaultStageRegistry('default'),
      stageThemeDrafts: [],
    }
  }
}

/** Les anciennes versions n'enregistraient qu'un écran par sortie (`displayId`). */
function migrateDisplays(stage: StageConfig): StageConfig {
  if (!stage.electron) return stage
  const { displayId, ...electron } = stage.electron as NonNullable<StageConfig['electron']> & { displayId?: string | null }
  return { ...stage, electron: { ...electron, displayIds: electron.displayIds ?? (displayId ? [displayId] : []) } }
}

function migrateStageRegistry(parsed: SettingsFile): StageRegistry {
  if (parsed.stages && parsed.stages.length > 0) {
    return {
      stages: parsed.stages.map(migrateDisplays),
      previewStageId: parsed.previewStageId ?? parsed.stages[0]!.id,
      liveStageIds:
        parsed.liveStageIds ??
        parsed.stages.filter((stage) => stage.enabled).map((stage) => stage.id),
    }
  }
  return createDefaultStageRegistry(parsed.activeThemeId ?? 'default')
}

export function writeSettingsFile(settings: SettingsFile): void {
  const settingsPath = getSettingsPath()
  mkdirSync(dirname(settingsPath), { recursive: true })
  const payload = JSON.stringify(settings, null, 2)
  const tempPath = `${settingsPath}.tmp`
  writeFileSync(tempPath, payload, 'utf8')
  try {
    renameSync(tempPath, settingsPath)
  } catch {
    if (existsSync(settingsPath)) {
      unlinkSync(settingsPath)
    }
    renameSync(tempPath, settingsPath)
  }
}
