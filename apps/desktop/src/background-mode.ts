import { app, Menu, nativeImage, Notification, Tray, type BrowserWindow, type NativeImage } from 'electron'
import { join } from 'node:path'
import { resolveAppIconPath } from './app-icon.js'
import { AUTO_START_FLAG, readBackgroundSettings, writeBackgroundSettings, type BackgroundSettings } from './background-settings.js'

/** Nom de l'entrée de démarrage de Windows ; `build/installer.nsh` l'efface à la désinstallation. */
const LOGIN_ITEM_NAME = 'VerseCast NDI'
const IS_WINDOWS = process.platform === 'win32'

export interface BackgroundState extends BackgroundSettings {
  openAtLogin: boolean
  /** Faux en développement, où l'exécutable est celui d'Electron, et sous Linux. */
  canOpenAtLogin: boolean
}

interface BackgroundModeOptions {
  getWindow: () => BrowserWindow | null
  quit: () => void
}

function trayImage(): NativeImage {
  const path = resolveAppIconPath()
  if (!path) return nativeImage.createEmpty()
  const source = nativeImage.createFromPath(path)
  const image = nativeImage.createEmpty()
  for (const scaleFactor of [1, 1.25, 1.5, 2, 3]) {
    const size = Math.round(16 * scaleFactor)
    image.addRepresentation({ scaleFactor, width: size, height: size, buffer: source.resize({ width: size, height: size, quality: 'best' }).toPNG() })
  }
  return image
}

/** Icône près de l'horloge, fenêtre masquée sans arrêter la diffusion, ouverture avec le système. */
export class BackgroundMode {
  private tray: Tray | null = null
  private explained = false
  private readonly path = join(app.getPath('userData'), 'desktop-settings.json')
  private settings = readBackgroundSettings(this.path)

  constructor(private readonly options: BackgroundModeOptions) {
    if (this.settings.softwareRendering) app.disableHardwareAcceleration()
  }

  start(): void {
    if (this.tray) return
    this.tray = new Tray(trayImage())
    this.tray.setToolTip('VerseCast')
    this.tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: 'Ouvrir VerseCast', click: () => this.show() },
        { type: 'separator' },
        { label: 'Quitter', click: this.options.quit },
      ]),
    )
    // Sur macOS, le clic ouvre déjà le menu.
    if (process.platform !== 'darwin') this.tray.on('click', () => this.show())
  }

  stop(): void {
    this.tray?.destroy()
    this.tray = null
  }

  get closesToTray(): boolean {
    return this.settings.closeToTray && this.tray !== null
  }

  get startsHidden(): boolean {
    const automatic = process.argv.includes(AUTO_START_FLAG) || (process.platform === 'darwin' && app.getLoginItemSettings().wasOpenedAtLogin)
    return automatic && this.settings.startHidden
  }

  show(): void {
    const window = this.options.getWindow()
    if (!window || window.isDestroyed()) return
    if (window.isMinimized()) window.restore()
    window.show()
    window.focus()
  }

  hide(): void {
    this.options.getWindow()?.hide()
    if (this.explained) return
    this.explained = true
    const title = 'VerseCast reste ouvert'
    const content = 'La diffusion continue. Cliquez sur l’icône près de l’horloge pour rouvrir la régie.'
    if (IS_WINDOWS) this.tray?.displayBalloon({ title, content, iconType: 'info' })
    else if (Notification.isSupported()) new Notification({ title, body: content }).show()
  }

  state(): BackgroundState {
    const canOpenAtLogin = app.isPackaged && process.platform !== 'linux'
    return { ...this.settings, canOpenAtLogin, openAtLogin: canOpenAtLogin && this.opensAtLogin() }
  }

  update(patch: unknown): BackgroundState {
    const { closeToTray, startHidden, softwareRendering, openAtLogin } = (patch ?? {}) as Partial<Record<keyof BackgroundState, unknown>>
    if (typeof closeToTray === 'boolean' || typeof startHidden === 'boolean' || typeof softwareRendering === 'boolean') {
      this.settings = {
        closeToTray: typeof closeToTray === 'boolean' ? closeToTray : this.settings.closeToTray,
        startHidden: typeof startHidden === 'boolean' ? startHidden : this.settings.startHidden,
        softwareRendering: typeof softwareRendering === 'boolean' ? softwareRendering : this.settings.softwareRendering,
      }
      writeBackgroundSettings(this.path, this.settings)
    }
    if (typeof openAtLogin === 'boolean' && this.state().canOpenAtLogin) {
      app.setLoginItemSettings({ openAtLogin, ...(IS_WINDOWS && { name: LOGIN_ITEM_NAME, args: [AUTO_START_FLAG] }) })
    }
    return this.state()
  }

  /** Lu dans le système à chaque fois : l'utilisateur peut aussi le couper dans le Gestionnaire des tâches. */
  private opensAtLogin(): boolean {
    const login = app.getLoginItemSettings()
    return IS_WINDOWS ? login.launchItems.some((item) => item.name === LOGIN_ITEM_NAME && item.enabled) : login.openAtLogin
  }
}
