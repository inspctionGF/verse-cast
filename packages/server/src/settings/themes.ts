import type { ThemeConfig, ThemeDraft, ThemePreset } from '@verse-cast/shared'
import { BUILTIN_THEME_PRESETS, DEFAULT_THEME, getThemePreset } from '@verse-cast/shared'
import { readSettingsFile, writeSettingsFile } from './file.js'

function readSettings() {
  return readSettingsFile()
}

function writeSettings(settings: ReturnType<typeof readSettingsFile>): void {
  writeSettingsFile(settings)
}

function normalizeThemeName(name: string): string {
  return name.trim()
}

function themeNameKey(name: string): string {
  return normalizeThemeName(name).toLowerCase()
}

function dedupeCustomThemesByName(themes: ThemePreset[]): ThemePreset[] {
  const byName = new Map<string, ThemePreset>()
  for (const theme of themes) {
    byName.set(themeNameKey(theme.name), theme)
  }
  return Array.from(byName.values())
}

export function listThemePresets(): ThemePreset[] {
  const settings = readSettings()
  const customThemes = dedupeCustomThemesByName(settings.customThemes)
  if (customThemes.length !== settings.customThemes.length) {
    writeSettings({ ...settings, customThemes })
  }
  return [...BUILTIN_THEME_PRESETS, ...customThemes]
}

export function getActiveThemeId(): string {
  return readSettings().activeThemeId
}

export function getActiveTheme(): ThemeConfig {
  const settings = readSettings()
  const draft =
    settings.themeDraft?.themeId === settings.activeThemeId ? settings.themeDraft.theme : null
  if (draft) {
    return { ...DEFAULT_THEME, ...draft }
  }
  const preset =
    getThemePreset(settings.activeThemeId) ??
    settings.customThemes.find((item) => item.id === settings.activeThemeId)
  return { ...DEFAULT_THEME, ...(preset?.theme ?? {}) }
}

export function getThemeDraft(): ThemeDraft | null {
  return readSettings().themeDraft ?? null
}

export function saveThemeDraft(themeId: string, theme: ThemeConfig): ThemeDraft {
  const settings = readSettings()
  const draft: ThemeDraft = {
    themeId,
    theme: { ...DEFAULT_THEME, ...theme },
    updatedAt: new Date().toISOString(),
  }
  settings.themeDraft = draft
  writeSettings(settings)
  return draft
}

export function clearThemeDraft(): void {
  const settings = readSettings()
  if (!settings.themeDraft) return
  settings.themeDraft = null
  writeSettings(settings)
}

export function setActiveThemeId(themeId: string): ThemePreset | null {
  const presets = listThemePresets()
  const preset = presets.find((item) => item.id === themeId)
  if (!preset) return null
  const settings = readSettings()
  settings.activeThemeId = themeId
  if (settings.themeDraft?.themeId === themeId) {
    settings.themeDraft = null
  }
  writeSettings(settings)
  return preset
}

export function saveCustomTheme(name: string, theme: ThemeConfig): ThemePreset {
  const settings = readSettings()
  const normalizedName = normalizeThemeName(name)
  const nameKey = themeNameKey(normalizedName)
  const themeData = { ...DEFAULT_THEME, ...theme }

  if (settings.customThemes.some((item) => themeNameKey(item.name) === nameKey)) {
    const error = new Error('Un thème personnalisé porte déjà ce nom.')
    error.name = 'ThemeNameExistsError'
    throw error
  }

  const preset: ThemePreset = {
    id: `custom-${Date.now()}`,
    name: normalizedName,
    theme: themeData,
  }

  settings.customThemes.push(preset)
  settings.themeDraft = null
  writeSettings(settings)
  return preset
}

export function updateCustomTheme(
  id: string,
  name: string,
  theme: ThemeConfig,
): ThemePreset | null {
  const settings = readSettings()
  const index = settings.customThemes.findIndex((item) => item.id === id)
  if (index === -1) return null

  const normalizedName = normalizeThemeName(name)
  const nameKey = themeNameKey(normalizedName)
  const themeData = { ...DEFAULT_THEME, ...theme }

  const preset: ThemePreset = {
    ...settings.customThemes[index],
    name: normalizedName,
    theme: themeData,
  }

  settings.customThemes = settings.customThemes.filter(
    (item) => item.id === id || themeNameKey(item.name) !== nameKey,
  )

  const nextIndex = settings.customThemes.findIndex((item) => item.id === id)
  if (nextIndex === -1) {
    settings.customThemes.push(preset)
  } else {
    settings.customThemes[nextIndex] = preset
  }

  settings.themeDraft = null
  writeSettings(settings)
  return preset
}
