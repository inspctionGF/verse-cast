import type { NdiRuntimeState, NdiTelemetry } from '@verse-cast/shared'
import { getAppPreferences } from '../settings/preferences.js'
import { getStageById, getStageRegistry } from '../settings/stages.js'

const DEFAULT_STATE: Omit<NdiRuntimeState, 'stageId' | 'sourceName' | 'ndiAutoStart'> = {
  enabled: false,
  running: false,
  lastError: null,
  installed: false,
  moduleVersion: null,
  appVersion: null,
  installPath: null,
  telemetry: null,
}

const stageStates = new Map<string, NdiRuntimeState>()
let globalNdiEnabled = false
let desktopInfo: Pick<NdiRuntimeState, 'installed' | 'moduleVersion' | 'appVersion' | 'installPath'> =
  {
    installed: false,
    moduleVersion: null,
    appVersion: null,
    installPath: null,
  }

function buildStageState(stageId: string, overrides: Partial<NdiRuntimeState> = {}): NdiRuntimeState {
  const stage = getStageById(stageId)
  const prefs = getAppPreferences()
  const existing = stageStates.get(stageId)
  return {
    ...DEFAULT_STATE,
    ...desktopInfo,
    ...existing,
    ...overrides,
    stageId,
    sourceName:
      overrides.sourceName ??
      stage?.ndi.sourceName ??
      existing?.sourceName ??
      `VerseCast-${stageId}`,
    enabled: stage?.ndi.enabled ? globalNdiEnabled : false,
    ndiAutoStart: prefs.ndiAutoStart,
  }
}

function ensureStageStates(): void {
  const registry = getStageRegistry()
  for (const stage of registry.stages) {
    if (!stageStates.has(stage.id)) {
      stageStates.set(stage.id, buildStageState(stage.id))
    }
  }
}

export function getNdiStates(): NdiRuntimeState[] {
  ensureStageStates()
  const registry = getStageRegistry()
  return registry.stages.map((stage) => getNdiStateForStage(stage.id))
}

export function getNdiState(): NdiRuntimeState {
  const states = getNdiStates()
  return states[0] ?? buildStageState('main')
}

export function getNdiStateForStage(stageId: string): NdiRuntimeState {
  ensureStageStates()
  const stage = getStageById(stageId)
  const state = stageStates.get(stageId) ?? buildStageState(stageId)
  const prefs = getAppPreferences()
  return {
    ...state,
    sourceName: stage?.ndi.sourceName ?? state.sourceName,
    enabled: stage?.ndi.enabled ? globalNdiEnabled : false,
    ndiAutoStart: prefs.ndiAutoStart,
    ...desktopInfo,
  }
}

export function setNdiEnabled(enabled: boolean): NdiRuntimeState[] {
  globalNdiEnabled = enabled
  ensureStageStates()
  const states = getNdiStates()
  for (const state of states) {
    stageStates.set(state.stageId ?? 'main', { ...state, enabled: enabled && Boolean(getStageById(state.stageId ?? '')?.ndi.enabled) })
  }
  return getNdiStates()
}

export function setNdiRuntime(
  stageId: string,
  running: boolean,
  lastError: string | null = null,
  telemetry?: NdiTelemetry | null,
): { state: NdiRuntimeState; broadcast: boolean } {
  ensureStageStates()
  const before = getNdiStateForStage(stageId)
  const next = buildStageState(stageId, {
    ...before,
    running,
    lastError,
    ...(telemetry !== undefined ? { telemetry } : {}),
  })
  stageStates.set(stageId, next)
  const after = getNdiStateForStage(stageId)

  const statusChanged =
    before.running !== after.running || (before.lastError ?? null) !== (after.lastError ?? null)

  const broadcast = statusChanged || telemetry === undefined

  return { state: after, broadcast }
}

export function setNdiDesktopInfo(info: {
  installed: boolean
  moduleVersion?: string | null
  appVersion?: string | null
  installPath?: string | null
}): NdiRuntimeState[] {
  desktopInfo = {
    installed: info.installed,
    moduleVersion: info.moduleVersion ?? null,
    appVersion: info.appVersion ?? null,
    installPath: info.installPath ?? null,
  }
  ensureStageStates()
  for (const [stageId, state] of stageStates) {
    stageStates.set(stageId, { ...state, ...desktopInfo })
  }
  return getNdiStates()
}

export function refreshNdiPreferences(): NdiRuntimeState[] {
  return getNdiStates()
}

export function isGlobalNdiEnabled(): boolean {
  return globalNdiEnabled
}

export function initNdiFromPreferences(): NdiRuntimeState[] {
  const prefs = getAppPreferences()
  if (prefs.ndiEnabled) {
    return setNdiEnabled(true)
  }
  return getNdiStates()
}
