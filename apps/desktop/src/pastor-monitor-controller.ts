import type { BrowserWindow } from 'electron'
import { BrowserWindow as ElectronBrowserWindow, screen } from 'electron'
import { DEFAULT_STAGE_ID } from '@verse-cast/shared'

interface PastorMonitorControllerOptions {
  getMonitorUrl: (stageId?: string) => string
  waitForUrl: (url: string, attempts?: number) => Promise<boolean>
}

export class PastorMonitorController {
  private window: BrowserWindow | null = null
  private stageId = DEFAULT_STAGE_ID

  constructor(private readonly options: PastorMonitorControllerOptions) {}

  async show(stageId = DEFAULT_STAGE_ID): Promise<void> {
    this.stageId = stageId
    const monitorUrl = this.options.getMonitorUrl(stageId)

    if (this.window && !this.window.isDestroyed()) {
      const currentUrl = this.window.webContents.getURL()
      if (!currentUrl.includes(`stage=${encodeURIComponent(stageId)}`)) {
        await this.window.loadURL(monitorUrl)
      }
      this.window.show()
      this.window.focus()
      return
    }

    const primary = screen.getPrimaryDisplay()
    const bounds = primary.workArea

    const win = new ElectronBrowserWindow({
      width: Math.min(1280, bounds.width),
      height: Math.min(720, bounds.height),
      x: bounds.x + 24,
      y: bounds.y + 24,
      minWidth: 640,
      minHeight: 360,
      title: 'VerseCast — Moniteur pasteur',
      autoHideMenuBar: true,
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        backgroundThrottling: false,
      },
    })

    win.setMenuBarVisibility(false)

    const ready = await this.options.waitForUrl(monitorUrl)
    if (!ready) {
      console.error(`Impossible de joindre le moniteur pasteur : ${monitorUrl}`)
    }

    await win.loadURL(monitorUrl)
    win.show()
    win.focus()

    win.on('closed', () => {
      this.window = null
    })

    this.window = win
  }

  hide(): void {
    if (!this.window || this.window.isDestroyed()) return
    this.window.hide()
  }

  toggle(stageId = DEFAULT_STAGE_ID): void {
    if (this.window && !this.window.isDestroyed() && this.window.isVisible()) {
      this.hide()
      return
    }
    void this.show(stageId)
  }

  reload(): void {
    if (!this.window || this.window.isDestroyed()) return
    this.window.webContents.reload()
  }

  getWindow(): BrowserWindow | null {
    if (!this.window || this.window.isDestroyed()) return null
    return this.window
  }

  getStageId(): string {
    return this.stageId
  }
}
