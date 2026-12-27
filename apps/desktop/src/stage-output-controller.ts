import { join } from 'node:path'
import type { BrowserWindow } from 'electron'
import { app, BrowserWindow as ElectronBrowserWindow, screen } from 'electron'
import type { StageConfig } from '@verse-cast/shared'
import { buildStageOutputUrl } from '@verse-cast/shared'
import { NdiHostProcess } from './ndi/host-process.js'
import { planStageWindows, projectionKey, type PlannedWindow } from './stage-windows.js'
import { hideWindowFromAltTab, restoreWindowInAltTab } from './win32-hide-alt-tab.js'

interface StageOutputControllerOptions {
  apiBase: string
  getOutputBaseUrl: () => string
  getParentWindow?: () => BrowserWindow | null
  waitForUrl: (url: string, attempts?: number) => Promise<boolean>
}

interface StageWindow extends PlannedWindow {
  stage: StageConfig
  win: BrowserWindow
  visibilityKey?: string
}

const NDI_ENABLED = process.env.NDI_ENABLED !== '0'
const OUTPUT_ONLY = process.env.VERSE_CAST_OUTPUT_ONLY === '1'
const OFFSCREEN_POSITION = -32000
/**
 * Une fenêtre de rendu hors écran n'est jamais visible. Placée à l'origine et sans cadre épais, elle
 * garde sa taille exacte en 1920 × 1080 même quand Windows agrandit l'affichage (125 %, 150 %).
 */
const OFFSCREEN_RENDER_POSITION = 0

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

const connectedDisplayIds = () => screen.getAllDisplays().map((display) => String(display.id))

function displayBounds(displayId: string | null): Electron.Rectangle | null {
  const target = screen.getAllDisplays().find((display) => String(display.id) === displayId)
  return target ? { ...target.bounds } : null
}

function sameBounds(a: Electron.Rectangle, b: Electron.Rectangle): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
}

export class StageOutputController {
  /** Une fenêtre par écran : une même sortie peut en occuper plusieurs. */
  private readonly windows = new Map<string, StageWindow>()
  /** Une sortie NDI vit dans son propre processus, que sa fenêtre soit projetée ou non. */
  private readonly ndiHosts = new Map<string, { key: string; host: NdiHostProcess }>()
  private ndiSync: Promise<void> = Promise.resolve()
  private stopped = false
  private syncTimer: NodeJS.Timeout | null = null
  private pendingSync: Promise<StageConfig[] | null> | null = null
  /** Les changements se suivent : une synchronisation partie avant un choix ne doit pas l'annuler. */
  private queue: Promise<unknown> = Promise.resolve()

  constructor(private readonly options: StageOutputControllerOptions) {}

  start(): void {
    this.syncTimer = setInterval(() => void this.syncFromServer(), 2000)
  }

  stop(): void {
    this.stopped = true
    if (this.syncTimer) clearInterval(this.syncTimer)
    this.syncTimer = null
    for (const { host } of this.ndiHosts.values()) host.kill()
    this.hideAllStages()
    this.ndiHosts.clear()
  }

  async openStageById(stageId: string): Promise<void> {
    await this.enqueue(async () => {
      const stage = await this.fetchStage(stageId)
      // Déjà projetée : elle est visible, une fenêtre de plus la doublerait.
      if (!stage || this.windowsOf(stageId).some((entry) => entry.mode === 'projection')) return
      await this.ensureWindow(stage, { key: stageId, mode: 'preview', displayId: null })
    })
  }

  reloadAll(): void {
    for (const { win } of this.windows.values()) {
      if (!win.isDestroyed()) win.webContents.reload()
    }
  }

  getPrimaryWindow(): BrowserWindow | null {
    const [first] = [...this.windowsOf('main'), ...this.windows.values()]
    return first && !first.win.isDestroyed() ? first.win : null
  }

  hideAllStages(): void {
    for (const key of [...this.windows.keys()]) this.closeWindow(key)
  }

  async restartNdi(): Promise<void> {
    await this.syncNdiHosts([], false)
    await this.syncNdiHosts(await this.fetchAllStages(), await this.fetchGlobalNdiEnabled())
  }

  /**
   * Projette une sortie sur ces écrans et la retire des autres. Liste vide : plus aucune projection.
   * `remember` : choix à retrouver avec « Reprendre » ; un arrêt n'en est pas un.
   */
  async setStageDisplays(stageId: string, displayIds: string[], remember = false): Promise<void> {
    await this.enqueue(async () => {
      if (displayIds.length > 0) await this.ensureStageLive(stageId)
      const before = await this.fetchAllStages()
      await this.patchStageElectron(stageId, { displayIds, ...(remember && { lastDisplayIds: displayIds }) })
      const stages = await this.fetchAllStages()
      const stage = stages.find((item) => item.id === stageId)
      if (!stage) return
      const opened = displayIds.filter((id) => !this.windows.has(projectionKey(stageId, id)))
      await this.reconcileStage(stage)
      if (displayIds.length > 0) await this.pushStageState(stageId)

      // La sortie recouvre la régie : elle prend le clavier pour qu'Échap la referme.
      const parent = this.options.getParentWindow?.()
      const parentDisplay = parent && String(screen.getDisplayMatching(parent.getBounds()).id)
      if (parentDisplay && opened.includes(parentDisplay)) {
        this.windows.get(projectionKey(stageId, parentDisplay))?.win.focus()
      }

      // Un écran ne montre qu'une sortie : la nouvelle, déjà affichée, remplace celle qui l'occupait.
      for (const item of stages) {
        const lost = before.find((old) => old.id === item.id)?.electron?.displayIds?.some((id) => displayIds.includes(id))
        if (item.id !== stageId && lost) await this.reconcileStage(item)
      }
    })
  }

  /** Échap sur un écran : lui seul s'arrête, les autres écrans de la sortie continuent. */
  private async leaveDisplay(stageId: string, displayId: string): Promise<void> {
    this.closeWindow(projectionKey(stageId, displayId))
    await this.enqueue(async () => {
      const stage = await this.fetchStage(stageId)
      const displayIds = stage?.electron?.displayIds?.filter((id) => id !== displayId)
      if (displayIds) await this.patchStageElectron(stageId, { displayIds })
    })
  }

  /**
   * Écran débranché : sa projection se ferme, sinon Windows la déplacerait sur la régie. Le choix de
   * l'écran reste enregistré, et la projection revient quand il est rebranché.
   */
  async handleDisplaysChanged(): Promise<void> {
    for (const entry of [...this.windows.values()]) {
      if (entry.mode !== 'projection') continue
      if (displayBounds(entry.displayId)) this.applyVisibility(entry)
      else this.closeWindow(entry.key)
    }
    await this.syncFromServer()
  }

  async syncFromServer(): Promise<void> {
    this.pendingSync ??= this.enqueue(() => this.syncWindows()).finally(() => {
      this.pendingSync = null
    })
    try {
      const stages = await this.pendingSync
      if (stages) await this.syncNdiHosts(stages, await this.fetchGlobalNdiEnabled())
    } catch (error) {
      console.error('[verse-cast:stage] Synchronisation des sorties échouée :', error)
    }
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task)
    this.queue = result.catch(() => undefined)
    return result
  }

  private async syncWindows(): Promise<StageConfig[] | null> {
    const stages = await this.fetchAllStages()
    // Serveur pas prêt : les fenêtres déjà ouvertes restent.
    if (stages.length === 0) return null
    for (const entry of [...this.windows.values()]) {
      if (!stages.some((stage) => stage.id === entry.stage.id)) this.closeWindow(entry.key)
    }
    await Promise.all(stages.map((stage) => this.reconcileStage(stage)))
    return stages
  }

  private windowsOf(stageId: string): StageWindow[] {
    return [...this.windows.values()].filter((entry) => entry.stage.id === stageId)
  }

  private async reconcileStage(stage: StageConfig): Promise<void> {
    if (this.stopped) return
    const planned = planStageWindows(stage, connectedDisplayIds(), OUTPUT_ONLY)
    for (const entry of this.windowsOf(stage.id)) {
      // Un aperçu ouvert depuis le menu reste tant que la sortie n'a pas d'autre fenêtre.
      if (entry.mode === 'preview' && planned.length === 0) continue
      if (!planned.some((item) => item.key === entry.key)) this.closeWindow(entry.key)
    }
    await Promise.all(planned.map((item) => this.ensureWindow(stage, item)))
  }

  private closeWindow(key: string): void {
    const entry = this.windows.get(key)
    this.windows.delete(key)
    if (entry && !entry.win.isDestroyed()) entry.win.destroy()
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
    electron: { displayIds: string[]; lastDisplayIds?: string[] },
  ): Promise<void> {
    const response = await fetch(`${this.options.apiBase}/api/stages/${stageId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ electron }),
    })
    if (!response.ok) throw new Error(`Écrans de la sortie ${stageId} non enregistrés (${response.status}).`)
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

  private applyVisibility(entry: StageWindow): void {
    const { win, stage, mode } = entry
    if (win.isDestroyed()) return

    const bounds = displayBounds(entry.displayId)
    const visibilityKey = JSON.stringify({ width: stage.output.width, height: stage.output.height, bounds })
    if (entry.visibilityKey === visibilityKey) return
    entry.visibilityKey = visibilityKey

    if (mode === 'projection') {
      if (!bounds) return
      restoreWindowInAltTab(win)
      win.setFocusable(true)
      win.setSkipTaskbar(false)
      if (win.isFullScreen() && !sameBounds(win.getBounds(), bounds)) win.setFullScreen(false)
      if (!win.isFullScreen()) {
        win.setBounds(bounds, false)
        win.setFullScreen(true)
      }
      if (!win.isVisible()) {
        win.showInactive()
      }
      return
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
    return (await this.fetchAllStages()).find((stage) => stage.id === stageId) ?? null
  }

  private async ensureWindow(stage: StageConfig, planned: PlannedWindow): Promise<void> {
    const outputUrl = resolveStageOutputUrl(this.options.getOutputBaseUrl(), stage)
    const existing = this.windows.get(planned.key)
    if (existing && !existing.win.isDestroyed() && existing.mode === planned.mode) {
      existing.stage = stage
      if (!outputUrlsMatch(existing.win.webContents.getURL(), outputUrl)) await this.loadOutput(existing, outputUrl)
      this.applyVisibility(existing)
      return
    }
    this.closeWindow(planned.key)

    const { mode, displayId } = planned
    const isBackground = mode === 'background'
    const bounds = displayBounds(displayId)
    const hiddenPosition = isBackground ? OFFSCREEN_RENDER_POSITION : OFFSCREEN_POSITION

    const created = new ElectronBrowserWindow({
      width: stage.output.width,
      height: stage.output.height,
      x: bounds?.x ?? hiddenPosition,
      y: bounds?.y ?? hiddenPosition,
      frame: false,
      thickFrame: !isBackground,
      resizable: !isBackground,
      fullscreenable: !isBackground,
      transparent: stage.output.transparent,
      backgroundColor: stage.output.transparent ? '#00000000' : '#000000',
      hasShadow: false,
      title: `VerseCast — ${stage.name}`,
      show: false,
      skipTaskbar: true,
      focusable: !isBackground,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        backgroundThrottling: false,
        offscreen: isBackground,
      },
    })
    const entry: StageWindow = { ...planned, stage, win: created }
    this.windows.set(entry.key, entry)

    created.setMenuBarVisibility(false)
    created.on('closed', () => {
      // Fenêtre déjà remplacée : la place appartient à la nouvelle.
      if (this.windows.get(entry.key) === entry) this.windows.delete(entry.key)
    })
    if (displayId) {
      created.webContents.on('before-input-event', (event, input) => {
        if (input.type !== 'keyDown' || input.key !== 'Escape') return
        event.preventDefault()
        this.leaveDisplay(stage.id, displayId).catch((error) => console.error('[verse-cast:stage]', error))
      })
    }
    if (isBackground) {
      created.webContents.on('did-finish-load', () => {
        if (!created.isDestroyed()) {
          created.webContents.invalidate()
        }
      })
    }

    await this.loadOutput(entry, outputUrl)
    this.applyVisibility(entry)
  }

  private async loadOutput({ win, stage }: StageWindow, outputUrl: string): Promise<void> {
    const ready = await this.options.waitForUrl(outputUrl)
    if (!ready) {
      console.error(`Impossible de joindre la sortie stage ${stage.id} : ${outputUrl}`)
    }
    // Fermée pendant l'attente : écran débranché ou Échap.
    if (win.isDestroyed()) return
    try {
      await win.loadURL(outputUrl)
    } catch (error) {
      console.error(`Échec du chargement de la sortie stage ${stage.id} (${outputUrl}) :`, error)
    }
  }
}
