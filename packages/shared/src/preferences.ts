/** Préférences applicatives persistées (settings.json). */
export interface AppPreferences {
  ndiAutoStart: boolean
  ndiEnabled: boolean
}

export const DEFAULT_APP_PREFERENCES: AppPreferences = {
  ndiAutoStart: true,
  ndiEnabled: false,
}
