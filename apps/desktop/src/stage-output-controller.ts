import { join } from 'node:path'
import type { BrowserWindow } from 'electron'
import { app, BrowserWindow as ElectronBrowserWindow, screen } from 'electron'
import type { StageConfig } from '@verse-cast/shared'
import { buildStageOutputUrl } from '@verse-cast/shared'
import { NdiHostProcess } from './ndi/host-process.js'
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
    displayFound: resolveDisplayBounds(stage) !== null,
    transparent: stage.output.transparent,
    width: stage.output.width,
    height: stage.output.height,
    name: stage.name,
  })
}

const NDI_ENABLED = process.env.NDI_ENABLED !== '0'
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

function sameBounds(a: Electron.Rectangle, b: Electron.Rectangle): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
}

export class StageOutputController {
  private readonly windows = new Map<string, BrowserWindow>()
  /** Une sortie NDI vit dans son propre processus, que sa fenêtre soit projetée ou non. */
  private readonly ndiHosts = new Map<string, { key: string; host: NdiHostProcess }>()
  private ndiSync: Promise<void> = Promise.resolve()
  private stopped = false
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
    this.stopped = true
    if (this.syncTimer) clearInterval(this.syncTimer)
    this.syncTimer = null
    if (this.ndiWatchTimer) clearInterval(this.ndiWatchTimer)
    this.ndiWatchTimer = null
    for (const { host } of this.ndiHosts.values()) host.kill()
    for (const win of this.windows.values()) {
      if (!win.isDestroyed()) win.destroy()
    }
    this.ndiHosts.clear()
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

  async restartNdi(): Promise<void> {
    await this.syncNdiHosts([], false)
    await this.syncNdiHosts(await this.fetchAllStages(), await this.fetchGlobalNdiEnabled())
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

  /**
   * Écran débranché : sa projection se ferme, sinon Windows la déplacerait sur la régie. Le choix de
   * l'écran reste enregistré, et la projection revient quand il est rebranché.
   */
  async handleDisplaysChanged(): Promise<void> {
    for (const [stageId, mode] of [...this.windowModes]) {
      const stage = this.stageConfigs.get(stageId)
      if (mode !== 'projection' || !stage) continue
      if (resolveDisplayBounds(stage)) this.applyStageVisibility(stageId)
      else this.closeStage(stageId)
    }
    await this.syncFromServer()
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

    if (this.stageNeedsWindow(stage)) {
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

      await this.syncNdiHosts(stages, globalNdiEnabled)

      for (const stage of stages) {
        const needsWindow = this.stageNeedsWindow(stage)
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

      for (const stage of stages) {
        const needsWindow = this.stageNeedsWindow(stage)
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
        this.syncedStageKeys.set(stage.id, syncKey)
      }

      await this.syncNdiHosts(stages, globalNdiEnabled)
    } catch (error) {
      console.error('[verse-cast:stage] Synchronisation NDI échouée :', error)
    }
  }

  private stageNeedsWindow(stage: StageConfig): boolean {
    if (process.env.VERSE_CAST_OUTPUT_ONLY === '1') return true
    if (stage.electron?.openOnStart) return true
    return resolveDisplayBounds(stage) !== null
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
    if (resolveDisplayBounds(stage)) return 'projection'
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
        if (win.isFullScreen() && !sameBounds(win.getBounds(), displayBounds)) win.setFullScreen(false)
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

  /** Les appels se suivent : deux sources du même nom ne doivent jamais se croiser sur le réseau. */
  private syncNdiHosts(stages: StageConfig[], globalNdiEnabled: boolean): Promise<void> {
    this.ndiSync = this.ndiSync.then(() => this.applyNdiHosts(stages, globalNdiEnabled)).catch((error) => console.error('[verse-cast:ndi]', error))
    return this.ndiSync
  }

  private async applyNdiHosts(stages: StageConfig[], globalNdiEnabled: boolean): Promise<void> {
    if (this.stopped) return
    const wanted = new Map(
      stages
        .filter((stage) => NDI_ENABLED && globalNdiEnabled && stage.ndi.enabled)
        .map((stage) => {
          const config = {
            stageId: stage.id,
            sourceName: stage.ndi.sourceName,
            url: resolveStageOutputUrl(this.options.getOutputBaseUrl(), stage),
            apiBase: this.options.apiBase,
            width: stage.output.width,
            height: stage.output.height,
            transparent: stage.output.transparent,
            userDataPath: join(app.getPath('userData'), 'ndi', encodeURIComponent(stage.id)),
          }
          return [stage.id, { key: JSON.stringify(config), config }] as const
        }),
    )
    await Promise.all(
      [...this.ndiHosts].map(async ([stageId, { key, host }]) => {
        if (wanted.get(stageId)?.key === key) return
        this.ndiHosts.delete(stageId)
        await host.stop()
      }),
    )
    if (this.stopped) return
    for (const [stageId, { key, config }] of wanted) {
      if (this.ndiHosts.has(stageId)) continue
      const host = new NdiHostProcess(config)
      this.ndiHosts.set(stageId, { key, host })
      host.start()
    }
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

    created.on('closed', () => {
      // Fenêtre déjà remplacée : ses réglages appartiennent à la nouvelle.
      if (this.windows.get(stage.id) !== created) return
      this.windows.delete(stage.id)
      this.stageConfigs.delete(stage.id)
      this.windowModes.delete(stage.id)
      this.syncedStageKeys.delete(stage.id)
      this.appliedVisibilityKeys.delete(stage.id)
    })

    this.applyStageVisibility(stage.id, true)
  }

  private detachStageWindow(stageId: string): void {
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
