import type { AppPreferences } from '@verse-cast/shared'
import { DEFAULT_APP_PREFERENCES } from '@verse-cast/shared'
import { readSettingsFile, writeSettingsFile } from './file.js'

export function getAppPreferences(): AppPreferences {
  const settings = readSettingsFile()
  return {
    ndiAutoStart: settings.ndiAutoStart ?? DEFAULT_APP_PREFERENCES.ndiAutoStart,
    ndiEnabled: settings.ndiEnabled ?? DEFAULT_APP_PREFERENCES.ndiEnabled,
  }
}

export function setAppPreferences(partial: Partial<AppPreferences>): AppPreferences {
  const settings = readSettingsFile()
  if (partial.ndiAutoStart !== undefined) {
    settings.ndiAutoStart = partial.ndiAutoStart
  }
  if (partial.ndiEnabled !== undefined) {
    settings.ndiEnabled = partial.ndiEnabled
  }
  writeSettingsFile(settings)
  return getAppPreferences()
}

export function persistNdiEnabled(enabled: boolean): AppPreferences {
  return setAppPreferences({ ndiEnabled: enabled })
}
