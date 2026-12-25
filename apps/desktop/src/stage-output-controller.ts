import type { BrowserWindow } from 'electron'
import { BrowserWindow as ElectronBrowserWindow, screen } from 'electron'
import type { StageConfig } from '@verse-cast/shared'
import { buildStageOutputUrl } from '@verse-cast/shared'
import { NdiFrameSender } from './ndi/sender.js'
import { hideWindowFromAltTab, restoreWindowInAltTab } from './win32-hide-alt-tab.js'

interface StageOutputControllerOptions {
  apiBase: string
  getOutputBaseUrl: () => string
  getParentWindow?: () => BrowserWindow | null
  waitForUrl: (url: string, attempts?: number) => Promise<boolean>
}

function buildStageSyncKey(stage: StageConfig): string {
  return JSON.stringify({
    openOnStart: stage.electron?.openOnStart,
    displayId: stage.electron?.displayId ?? null,
    transparent: stage.output.transparent,
    width: stage.output.width,
    height: stage.output.height,
    name: stage.name,
    ndiSource: stage.ndi.sourceName,
  })
}

const OFFSCREEN_POSITION = -32000
/**
 * Une fenêtre de rendu hors écran n'est jamais visible. Placée à l'origine et sans cadre épais, elle
 * garde sa taille exacte en 1920 × 1080 même quand Windows agrandit l'affichage (125 %, 150 %).
 */
const OFFSCREEN_RENDER_POSITION = 0

type StageWindowMode = 'background' | 'projection' | 'preview'

function resolveStageOutputUrl(baseOutputUrl: string, stage: StageConfig): string {
  const root = baseOutputUrl.split('?')[0] ?? baseOutputUrl
  const normalized = root.endsWith('/') ? root : `${root}/`
  return buildStageOutputUrl(normalized, stage.id, stage.output.transparent)
}

function outputUrlsMatch(currentUrl: string, expectedUrl: string): boolean {
  try {
    const current = new URL(currentUrl)
    const expected = new URL(expectedUrl, current.origin)
    return (
      current.pathname === expected.pathname &&
      current.searchParams.get('stage') === expected.searchParams.get('stage')
    )
  } catch {
    return currentUrl === expectedUrl
  }
}

function resolveDisplayBounds(stage: StageConfig): Electron.Rectangle | null {
  if (!stage.electron?.displayId) return null
  const target = screen
    .getAllDisplays()
    .find((display) => String(display.id) === stage.electron?.displayId)
  if (!target) return null
  return { ...target.bounds }
}

export class StageOutputController {
  private readonly windows = new Map<string, BrowserWindow>()
  private readonly ndiSenders = new Map<string, NdiFrameSender>()
  private readonly stageConfigs = new Map<string, StageConfig>()
  private readonly windowModes = new Map<string, StageWindowMode>()
  private syncTimer: NodeJS.Timeout | null = null
  private ndiWatchTimer: NodeJS.Timeout | null = null
  private syncInFlight: Promise<void> | null = null
  private readonly ensureWindowByStage = new Map<string, Promise<void>>()
  private readonly syncedStageKeys = new Map<string, string>()
  private readonly appliedVisibilityKeys = new Map<string, string>()

  constructor(private readonly options: StageOutputControllerOptions) {}

  start(): void {
    this.syncTimer = setInterval(() => void this.syncFromServer(), 5000)
    this.ndiWatchTimer = setInterval(() => void this.watchNdiWindowState(), 2000)
  }

  stop(): void {
    if (this.syncTimer) clearInterval(this.syncTimer)
    this.syncTimer = null
    if (this.ndiWatchTimer) clearInterval(this.ndiWatchTimer)
    this.ndiWatchTimer = null
    for (const sender of this.ndiSenders.values()) {
      sender.stop()
    }
    for (const win of this.windows.values()) {
      if (!win.isDestroyed()) win.destroy()
    }
    this.ndiSenders.clear()
    this.windows.clear()
    this.stageConfigs.clear()
    this.windowModes.clear()
    this.syncedStageKeys.clear()
    this.appliedVisibilityKeys.clear()
  }

  async ensureStageBackground(stageId: string): Promise<void> {
    await this.reconcileStageById(stageId)
  }

  async openStage(stage: StageConfig): Promise<void> {
    await this.ensureStageWindow(stage, { mode: 'preview' })
    this.applyStageVisibility(stage.id)
  }

  async openStageById(stageId: string): Promise<void> {
    const stage = await this.fetchStage(stageId)
    if (stage) await this.openStage(stage)
  }

  closeStage(stageId: string): void {
    const sender = this.ndiSenders.get(stageId)
    sender?.stop()
    this.ndiSenders.delete(stageId)
    const win = this.windows.get(stageId)
    if (win && !win.isDestroyed()) {
      win.destroy()
    }
    this.windows.delete(stageId)
    this.stageConfigs.delete(stageId)
    this.windowModes.delete(stageId)
    this.syncedStageKeys.delete(stageId)
    this.appliedVisibilityKeys.delete(stageId)
  }

  reloadStage(stageId: string): void {
    const win = this.windows.get(stageId)
    if (win && !win.isDestroyed()) {
      win.webContents.reload()
    }
  }

  reloadAll(): void {
    for (const stageId of this.windows.keys()) {
      this.reloadStage(stageId)
    }
  }

  getWindow(stageId: string): BrowserWindow | null {
    const win = this.windows.get(stageId)
    if (!win || win.isDestroyed()) return null
    return win
  }

  getPrimaryWindow(): BrowserWindow | null {
    return this.getWindow('main') ?? this.windows.values().next().value ?? null
  }

  showPrimaryStage(): void {
    void this.ensureStageBackground('main')
  }

  hidePrimaryStage(): void {
    this.closeStage('main')
  }

  showStage(stageId: string): void {
    void this.ensureStageBackground(stageId)
  }

  hideStage(stageId: string): void {
    this.closeStage(stageId)
  }

  hideAllStages(): void {
    for (const stageId of [...this.windows.keys()]) {
      this.hideStage(stageId)
    }
  }

  async restartNdi(stageId?: string): Promise<void> {
    const globalNdiEnabled = await this.fetchGlobalNdiEnabled()
    if (!globalNdiEnabled) return

    const stages = await this.fetchAllStages()
    const targetStages = stageId
      ? stages.filter((stage) => stage.id === stageId)
      : stages.filter((stage) => stage.ndi.enabled)

    for (const stage of targetStages) {
      await this.ensureStageWindow(stage, { forceReload: true })
    }

    if (stageId) {
      await this.ndiSenders.get(stageId)?.restart()
      return
    }

    await this.kickNdiSenders()
  }

  async projectStageToDisplay(stageId: string, displayId: string): Promise<void> {
    await this.ensureStageLive(stageId)
    const previous = await this.fetchAllStages()
    const from = previous.find((item) => item.id === stageId)?.electron?.displayId
    // Une fenêtre déjà en plein écran ne change pas d'écran : on la recrée sur le nouveau.
    if (from && from !== displayId) this.detachStageWindow(stageId)
    await this.patchStageElectron(stageId, { displayId })
    const stage = await this.fetchStage(stageId)
    if (!stage) return
    await this.ensureStageWindow(stage, { forceReload: true })
    await this.pushStageState(stageId)
    this.applyStageVisibility(stageId)

    // La sortie recouvre la régie : elle prend le clavier pour qu'Échap la referme.
    const parent = this.options.getParentWindow?.()
    if (parent && String(screen.getDisplayMatching(parent.getBounds()).id) === displayId) {
      this.getWindow(stageId)?.focus()
    }

    // Un écran ne montre qu'une sortie : la nouvelle remplace celle qui l'occupait.
    for (const item of previous) {
      if (item.id !== stageId && item.electron?.displayId === displayId) await this.stopStageProjection(item.id)
    }
  }

  async stopStageProjection(stageId: string): Promise<void> {
    await this.patchStageElectron(stageId, { displayId: null })
    await this.reconcileStageById(stageId)
  }

  async syncFromServer(): Promise<void> {
    if (this.syncInFlight) {
      await this.syncInFlight
      return
    }

    this.syncInFlight = this.runSyncFromServer()
    try {
      await this.syncInFlight
    } finally {
      this.syncInFlight = null
    }
  }

  async reconcileStageById(stageId: string): Promise<void> {
    const stage = await this.fetchStage(stageId)
    if (!stage) {
      if (this.getWindow(stageId)) this.closeStage(stageId)
      return
    }

    const globalNdiEnabled = await this.fetchGlobalNdiEnabled()
    if (this.stageNeedsWindow(stage, globalNdiEnabled)) {
      await this.ensureStageWindow(stage)
      this.syncedStageKeys.set(stage.id, buildStageSyncKey(stage))
      return
    }

    if (this.getWindow(stageId)) {
      this.closeStage(stageId)
    }
  }

  private async watchNdiWindowState(): Promise<void> {
    try {
      const response = await fetch(`${this.options.apiBase}/api/stages`)
      if (!response.ok) return
      const payload = (await response.json()) as {
        registry: { stages: StageConfig[] }
      }
      const stages = payload.registry?.stages ?? []
      const globalNdiEnabled = await this.fetchGlobalNdiEnabled()

      for (const stage of stages) {
        const needsWindow = this.stageNeedsWindow(stage, globalNdiEnabled)
        const hasWindow = Boolean(this.getWindow(stage.id))
        const mode = this.windowModes.get(stage.id)

        if (needsWindow && !hasWindow) {
          await this.reconcileStageById(stage.id)
          continue
        }

        if (!needsWindow && hasWindow && mode !== 'preview') {
          await this.reconcileStageById(stage.id)
        }
      }
    } catch {
      // Serveur pas prêt.
    }
  }

  private async runSyncFromServer(): Promise<void> {
    try {
      const response = await fetch(`${this.options.apiBase}/api/stages`)
      if (!response.ok) return
      const payload = (await response.json()) as {
        registry: { stages: StageConfig[] }
      }
      const stages = payload.registry?.stages ?? []
      const globalNdiEnabled = await this.fetchGlobalNdiEnabled()
      const createdStageIds: string[] = []

      for (const stage of stages) {
        const needsWindow = this.stageNeedsWindow(stage, globalNdiEnabled)
        const hasWindow = Boolean(this.getWindow(stage.id))

        if (!needsWindow) {
          if (hasWindow && this.windowModes.get(stage.id) !== 'preview') {
            this.closeStage(stage.id)
          }
          continue
        }

        const syncKey = buildStageSyncKey(stage)
        if (hasWindow && this.syncedStageKeys.get(stage.id) === syncKey) continue

        await this.ensureStageWindow(stage)
        if (!hasWindow) {
          createdStageIds.push(stage.id)
        }
        this.syncedStageKeys.set(stage.id, syncKey)
      }

      if (globalNdiEnabled && createdStageIds.length > 0) {
        await this.kickNdiSenders()
      }
    } catch (error) {
      console.error('[verse-cast:stage] Synchronisation NDI échouée :', error)
    }
  }

  private stageNeedsWindow(stage: StageConfig, globalNdiEnabled: boolean): boolean {
    if (process.env.VERSE_CAST_OUTPUT_ONLY === '1') return true
    if (stage.electron?.openOnStart) return true
    if (stage.electron?.displayId) return true
    if (globalNdiEnabled && stage.ndi.enabled) return true
    return false
  }

  private async fetchGlobalNdiEnabled(): Promise<boolean> {
    try {
      const response = await fetch(`${this.options.apiBase}/api/ndi`)
      if (!response.ok) return false
      const payload = (await response.json()) as {
        state?: { enabled: boolean }
        states?: Array<{ enabled: boolean }>
      }
      if (payload.state?.enabled) return true
      return Boolean(payload.states?.some((item) => item.enabled))
    } catch {
      return false
    }
  }

  private async patchStageElectron(
    stageId: string,
    electron: { displayId?: string | null },
  ): Promise<void> {
    await fetch(`${this.options.apiBase}/api/stages/${stageId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ electron }),
    })
  }

  private async ensureStageLive(stageId: string): Promise<void> {
    try {
      const response = await fetch(`${this.options.apiBase}/api/stages`)
      if (!response.ok) return
      const payload = (await response.json()) as {
        registry: { stages: StageConfig[]; liveStageIds: string[] }
      }
      const registry = payload.registry
      const stage = registry.stages.find((item) => item.id === stageId)
      if (!stage) return

      if (!stage.enabled) {
        await fetch(`${this.options.apiBase}/api/stages/${stageId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enabled: true }),
        })
      }

      if (!registry.liveStageIds.includes(stageId)) {
        await fetch(`${this.options.apiBase}/api/stages/live`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            stageIds: [...new Set([...registry.liveStageIds, stageId])],
          }),
        })
      }
    } catch {
      // Ignorer si le serveur n'est pas prêt.
    }
  }

  private async pushStageState(stageId: string): Promise<void> {
    try {
      await fetch(`${this.options.apiBase}/api/stages/${stageId}/sync`, {
        method: 'POST',
      })
    } catch {
      // Ignorer.
    }
  }

  private resolveWindowMode(stage: StageConfig): StageWindowMode {
    if (process.env.VERSE_CAST_OUTPUT_ONLY === '1') return 'preview'
    if (stage.electron?.displayId) return 'projection'
    return 'background'
  }

  private buildVisibilityKey(stage: StageConfig, mode: StageWindowMode): string {
    const displayBounds = mode === 'projection' ? resolveDisplayBounds(stage) : null
    return JSON.stringify({
      mode,
      displayId: stage.electron?.displayId ?? null,
      width: stage.output.width,
      height: stage.output.height,
      bounds: displayBounds,
    })
  }

  private applyStageVisibility(stageId: string, force = false): void {
    const win = this.getWindow(stageId)
    const stage = this.stageConfigs.get(stageId)
    if (!win || !stage || win.isDestroyed()) return

    const mode = this.resolveWindowMode(stage)
    const visibilityKey = this.buildVisibilityKey(stage, mode)
    if (!force && this.appliedVisibilityKeys.get(stageId) === visibilityKey) return
    this.appliedVisibilityKeys.set(stageId, visibilityKey)

    if (mode === 'projection') {
      const displayBounds = resolveDisplayBounds(stage)
      if (displayBounds) {
        restoreWindowInAltTab(win)
        win.setFocusable(true)
        win.setSkipTaskbar(false)
        if (!win.isFullScreen()) {
          win.setBounds(displayBounds, false)
          win.setFullScreen(true)
        }
        if (!win.isVisible()) {
          win.showInactive()
        }
        return
      }
    }

    if (mode === 'preview') {
      restoreWindowInAltTab(win)
      win.setFocusable(true)
      win.setSkipTaskbar(false)
      if (win.isFullScreen()) {
        win.setFullScreen(false)
      }
      win.center()
      if (!win.isVisible()) {
        win.showInactive()
      }
      return
    }

    win.setFocusable(false)
    win.setSkipTaskbar(true)
    hideWindowFromAltTab(win)

    if (win.isFullScreen()) {
      win.setFullScreen(false)
    }

    const position = win.webContents.isOffscreen() ? OFFSCREEN_RENDER_POSITION : OFFSCREEN_POSITION
    const current = win.getBounds()
    const targetWidth = stage.output.width
    const targetHeight = stage.output.height
    if (
      current.x !== position ||
      current.y !== position ||
      current.width !== targetWidth ||
      current.height !== targetHeight
    ) {
      win.setBounds(
        {
          x: position,
          y: position,
          width: targetWidth,
          height: targetHeight,
        },
        false,
      )
    }

    if (win.isVisible() && !win.webContents.isOffscreen()) {
      win.hide()
    }
  }

  private attachNdiSender(stage: StageConfig, win: BrowserWindow): NdiFrameSender {
    const existing = this.ndiSenders.get(stage.id)
    if (existing?.sourceName === stage.ndi.sourceName) return existing
    existing?.stop({ replaced: true })

    const sender = new NdiFrameSender(
      win,
      this.options.apiBase,
      stage.id,
      stage.ndi.sourceName,
      {
        onNdiEnabledChange: () => {
          void this.reconcileStageById(stage.id)
        },
      },
    )
    sender.start()
    this.ndiSenders.set(stage.id, sender)
    return sender
  }

  private async kickNdiSenders(): Promise<void> {
    const globalNdiEnabled = await this.fetchGlobalNdiEnabled()
    if (!globalNdiEnabled) return
    await Promise.all([...this.ndiSenders.values()].map((sender) => sender.restart()))
  }

  private async fetchAllStages(): Promise<StageConfig[]> {
    try {
      const response = await fetch(`${this.options.apiBase}/api/stages`)
      if (!response.ok) return []
      const payload = (await response.json()) as {
        registry: { stages: StageConfig[] }
      }
      return payload.registry?.stages ?? []
    } catch {
      return []
    }
  }

  private async fetchStage(stageId: string): Promise<StageConfig | null> {
    try {
      const response = await fetch(`${this.options.apiBase}/api/stages`)
      if (!response.ok) return null
      const payload = (await response.json()) as {
        registry: { stages: StageConfig[] }
      }
      return payload.registry.stages.find((stage) => stage.id === stageId) ?? null
    } catch {
      return null
    }
  }

  private async ensureStageWindow(
    stage: StageConfig,
    options: { forceReload?: boolean; mode?: StageWindowMode } = {},
  ): Promise<void> {
    const inFlight = this.ensureWindowByStage.get(stage.id)
    if (inFlight) {
      await inFlight
      if (!options.forceReload && !options.mode) return
    }

    const task = this.runEnsureStageWindow(stage, options)
    this.ensureWindowByStage.set(stage.id, task)
    try {
      await task
    } finally {
      if (this.ensureWindowByStage.get(stage.id) === task) {
        this.ensureWindowByStage.delete(stage.id)
      }
    }
  }

  private async runEnsureStageWindow(
    stage: StageConfig,
    options: { forceReload?: boolean; mode?: StageWindowMode } = {},
  ): Promise<void> {
    this.stageConfigs.set(stage.id, stage)

    const outputUrl = resolveStageOutputUrl(this.options.getOutputBaseUrl(), stage)
    const nextMode = options.mode ?? this.resolveWindowMode(stage)
    const existing = this.windows.get(stage.id)
    const previousMode = this.windowModes.get(stage.id)

    if (existing && !existing.isDestroyed() && previousMode !== nextMode) {
      this.detachStageWindow(stage.id)
    }

    const win = this.windows.get(stage.id)
    if (win && !win.isDestroyed()) {
      const currentUrl = win.webContents.getURL()
      const urlChanged = options.forceReload || !outputUrlsMatch(currentUrl, outputUrl)
      const modeChanged = previousMode !== nextMode
      if (urlChanged) {
        const ready = await this.options.waitForUrl(outputUrl)
        if (!ready) {
          console.error(`Impossible de joindre la sortie stage ${stage.id} : ${outputUrl}`)
        }
        try {
          await win.loadURL(outputUrl)
        } catch (error) {
          console.error(
            `Échec du rechargement de la sortie stage ${stage.id} (${outputUrl}) :`,
            error,
          )
        }
      }
      if (urlChanged || modeChanged || options.forceReload) {
        this.appliedVisibilityKeys.delete(stage.id)
        this.applyStageVisibility(stage.id, true)
      }
      this.attachNdiSender(stage, win)
      return
    }

    const isBackground = nextMode === 'background'
    const displayBounds = nextMode === 'projection' ? resolveDisplayBounds(stage) : null
    const hiddenPosition = isBackground ? OFFSCREEN_RENDER_POSITION : OFFSCREEN_POSITION

    const created = new ElectronBrowserWindow({
      width: stage.output.width,
      height: stage.output.height,
      x: displayBounds?.x ?? hiddenPosition,
      y: displayBounds?.y ?? hiddenPosition,
      frame: false,
      thickFrame: !isBackground,
      resizable: !isBackground,
      fullscreenable: nextMode !== 'background',
      transparent: stage.output.transparent,
      backgroundColor: stage.output.transparent ? '#00000000' : '#000000',
      hasShadow: false,
      title: `VerseCast — ${stage.name}`,
      show: false,
      skipTaskbar: true,
      focusable: nextMode !== 'background',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        backgroundThrottling: false,
        offscreen: isBackground,
      },
    })

    created.setMenuBarVisibility(false)
    if (nextMode === 'projection') {
      this.attachProjectionKeyboard(created, stage.id)
    }

    this.windows.set(stage.id, created)
    this.windowModes.set(stage.id, nextMode)

    if (isBackground) {
      created.webContents.on('did-finish-load', () => {
        if (!created.isDestroyed()) {
          created.webContents.invalidate()
        }
      })
    }

    const ready = await this.options.waitForUrl(outputUrl)
    if (!ready) {
      console.error(`Impossible de joindre la sortie stage ${stage.id} : ${outputUrl}`)
    }

    try {
      await created.loadURL(outputUrl)
    } catch (error) {
      console.error(
        `Échec du chargement de la sortie stage ${stage.id} (${outputUrl}) :`,
        error,
      )
    }

    // L'émetteur NDI doit démarrer même si le chargement de la sortie échoue,
    // afin de remonter un état réel (actif ou erreur explicite) au lieu de
    // laisser le badge figé sur « NDI en attente ».
    this.attachNdiSender(stage, created)

    created.on('closed', () => {
      // Fenêtre déjà remplacée : ses réglages appartiennent à la nouvelle.
      if (this.windows.get(stage.id) !== created) return
      this.ndiSenders.get(stage.id)?.stop()
      this.ndiSenders.delete(stage.id)
      this.windows.delete(stage.id)
      this.stageConfigs.delete(stage.id)
      this.windowModes.delete(stage.id)
      this.syncedStageKeys.delete(stage.id)
      this.appliedVisibilityKeys.delete(stage.id)
    })

    this.applyStageVisibility(stage.id, true)
  }

  private detachStageWindow(stageId: string): void {
    this.ndiSenders.get(stageId)?.stop()
    this.ndiSenders.delete(stageId)
    const win = this.windows.get(stageId)
    this.windows.delete(stageId)
    this.windowModes.delete(stageId)
    this.appliedVisibilityKeys.delete(stageId)
    if (win && !win.isDestroyed()) {
      win.destroy()
    }
  }

  private attachProjectionKeyboard(win: BrowserWindow, stageId: string): void {
    win.webContents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown' || input.key !== 'Escape') return
      const stage = this.stageConfigs.get(stageId)
      if (!stage?.electron?.displayId) return
      event.preventDefault()
      void this.stopStageProjection(stageId)
    })
  }
}
