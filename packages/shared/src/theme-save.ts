import type { ThemePreset } from './themes.js'

export function normalizeThemeName(name: string): string {
  return name.trim()
}

export function themeNameKey(name: string): string {
  return normalizeThemeName(name).toLowerCase()
}

export function findCustomThemeByName(
  presets: ThemePreset[],
  name: string,
): ThemePreset | undefined {
  const key = themeNameKey(name)
  return presets.find((preset) => !preset.builtin && themeNameKey(preset.name) === key)
}

export function suggestUniqueThemeName(baseName: string, presets: ThemePreset[]): string {
  const keys = new Set(
    presets.filter((preset) => !preset.builtin).map((preset) => themeNameKey(preset.name)),
  )
  const normalized = normalizeThemeName(baseName)
  if (!keys.has(themeNameKey(normalized))) return normalized

  const rootMatch = normalized.match(/^(.+?)\s*\(copie(?:\s+(\d+))?\)$/i)
  const root = rootMatch?.[1]?.trim() ?? normalized

  const firstCopy = `${root} (copie)`
  if (!keys.has(themeNameKey(firstCopy))) return firstCopy

  let index = 2
  while (keys.has(themeNameKey(`${root} (copie ${index})`))) index += 1
  return `${root} (copie ${index})`
}

export type ThemeSaveResolution =
  | { type: 'update'; themeId: string }
  | { type: 'create' }
  | { type: 'conflict'; existing: ThemePreset; suggestedName: string }

export type ThemeSavePromptKind = 'update' | 'create' | 'conflict'

export interface ThemeSavePromptContext {
  kind: ThemeSavePromptKind
  requestedName: string
  suggestedName: string
  updateTargetId: string | null
  updateTargetName: string | null
  overwriteTargetId: string | null
  overwriteTargetName: string | null
}

export function resolveThemeSave(
  presets: ThemePreset[],
  activeThemeId: string,
  name: string,
): ThemeSaveResolution {
  const trimmedName = normalizeThemeName(name)
  const activePreset = presets.find((preset) => preset.id === activeThemeId)
  const existing = findCustomThemeByName(presets, trimmedName)
  const isSameNameAsActive =
    activePreset != null && themeNameKey(activePreset.name) === themeNameKey(trimmedName)

  if (existing && activePreset && !activePreset.builtin && existing.id === activePreset.id) {
    return { type: 'update', themeId: activePreset.id }
  }

  if (existing) {
    return {
      type: 'conflict',
      existing,
      suggestedName: suggestUniqueThemeName(trimmedName, presets),
    }
  }

  if (activePreset && !activePreset.builtin && isSameNameAsActive) {
    return { type: 'update', themeId: activePreset.id }
  }

  return { type: 'create' }
}

export function buildThemeSavePrompt(
  presets: ThemePreset[],
  activeThemeId: string,
  name: string,
): ThemeSavePromptContext {
  const trimmedName = normalizeThemeName(name)
  const resolution = resolveThemeSave(presets, activeThemeId, trimmedName)

  if (resolution.type === 'conflict') {
    return {
      kind: 'conflict',
      requestedName: trimmedName,
      suggestedName: resolution.suggestedName,
      updateTargetId: null,
      updateTargetName: null,
      overwriteTargetId: resolution.existing.id,
      overwriteTargetName: resolution.existing.name,
    }
  }

  if (resolution.type === 'update') {
    const target = presets.find((preset) => preset.id === resolution.themeId)
    return {
      kind: 'update',
      requestedName: trimmedName,
      suggestedName: suggestUniqueThemeName(trimmedName, presets),
      updateTargetId: resolution.themeId,
      updateTargetName: target?.name ?? trimmedName,
      overwriteTargetId: null,
      overwriteTargetName: null,
    }
  }

  return {
    kind: 'create',
    requestedName: trimmedName,
    suggestedName: suggestUniqueThemeName(trimmedName, presets),
    updateTargetId: null,
    updateTargetName: null,
    overwriteTargetId: null,
    overwriteTargetName: null,
  }
}
