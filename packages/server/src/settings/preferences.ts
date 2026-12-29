import type { AppPreferences } from '@verse-cast/shared'
import { DEFAULT_APP_PREFERENCES } from '@verse-cast/shared'
import { readSettingsFile, writeSettingsFile } from './file.js'

export function getAppPreferences(): AppPreferences {
  const settings = readSettingsFile()
  return {
    ndiAutoStart: settings.ndiAutoStart ?? DEFAULT_APP_PREFERENCES.ndiAutoStart,
    ndiEnabled: settings.ndiEnabled ?? DEFAULT_APP_PREFERENCES.ndiEnabled,
    companionLock: settings.companionLock ?? DEFAULT_APP_PREFERENCES.companionLock,
    ccliLicense: settings.ccliLicense ?? DEFAULT_APP_PREFERENCES.ccliLicense,
    autoplay: { ...DEFAULT_APP_PREFERENCES.autoplay, ...settings.autoplay },
    paste: { ...DEFAULT_APP_PREFERENCES.paste, ...settings.paste },
    motionCurves: settings.motionCurves ?? DEFAULT_APP_PREFERENCES.motionCurves,
  }
}

export function setAppPreferences(partial: Partial<AppPreferences>): AppPreferences {
  const given = Object.fromEntries(Object.entries(partial).filter(([, value]) => value !== undefined))
  writeSettingsFile({ ...readSettingsFile(), ...given })
  return getAppPreferences()
}

export function persistNdiEnabled(enabled: boolean): AppPreferences {
  return setAppPreferences({ ndiEnabled: enabled })
}
