import { mkdirSync, readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs'
import { dirname } from 'node:path'
import type { AutoplayPreferences, MediaSourceId, ObsConnection, OscSettings, PastePreferences, SavedCurve, ThemeDraft, ThemePreset } from '@verse-cast/shared'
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
  companionLock?: boolean
  ccliLicense?: string
  autoplay?: AutoplayPreferences
  paste?: PastePreferences
  motionCurves?: SavedCurve[]
  obs?: ObsConnection
}

const LOCKED = new Set(['EPERM', 'EACCES', 'EBUSY'])
const RETRY_DELAYS_MS = [10, 30, 80, 200]

/** Un antivirus ou une synchronisation peut tenir le fichier un instant : on réessaie avant de renoncer. */
export function retryLocked<T>(action: () => T): T {
  for (const delay of RETRY_DELAYS_MS) {
    try {
      return action()
    } catch (error) {
      if (!LOCKED.has((error as NodeJS.ErrnoException).code ?? '')) throw error
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, delay)
    }
  }
  return action()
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
  // Hors du `try` : un fichier illisible ne doit pas passer pour vide, la prochaine écriture effacerait les réglages.
  const content = retryLocked(() => readFileSync(settingsPath, 'utf8'))
  try {
    const parsed = JSON.parse(content) as SettingsFile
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
      companionLock: parsed.companionLock,
      ccliLicense: parsed.ccliLicense,
      autoplay: parsed.autoplay,
      paste: parsed.paste,
      motionCurves: parsed.motionCurves,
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
  retryLocked(() => renameSync(tempPath, settingsPath))
}
