import { app, BrowserWindow } from 'electron'
import type { NdiHostConfig } from './host-process.js'
import { NdiFrameSender } from './sender.js'

const RELOAD_MS = 2000

/**
 * Processus d'une seule sortie NDI : il dessine la page de la sortie hors écran et envoie ses images.
 * Il dessine lui-même, car passer des images 1080p d'un processus à l'autre coûte plus cher que les envoyer.
 */
const config = JSON.parse(process.env.VERSE_CAST_NDI_HOST!) as NdiHostConfig
app.setPath('userData', config.userDataPath)
app.dock?.hide()

// Sans régie, plus personne ne pourrait arrêter cette source.
process.on('disconnect', () => app.exit(0))

function run(): void {
  // À l'origine et sans cadre épais, la fenêtre garde sa taille exacte même quand Windows agrandit l'affichage.
  const bounds = { x: 0, y: 0, width: config.width, height: config.height }
  const win = new BrowserWindow({
    ...bounds,
    show: false,
    frame: false,
    thickFrame: false,
    resizable: false,
    skipTaskbar: true,
    focusable: false,
    hasShadow: false,
    transparent: config.transparent,
    backgroundColor: config.transparent ? '#00000000' : '#000000',
    webPreferences: { nodeIntegration: false, contextIsolation: true, backgroundThrottling: false, offscreen: true },
  })
  win.setBounds(bounds)

  // L'échec est traité par « did-fail-load ».
  const load = () => void win.loadURL(config.url).catch(() => undefined)
  // La régie relance un processus arrêté ; une page morte, elle, resterait figée à l'antenne.
  win.webContents.on('render-process-gone', () => app.exit(1))
  win.webContents.on('did-finish-load', () => win.webContents.invalidate())
  win.webContents.on('did-fail-load', (_event, _code, _description, _url, isMainFrame) => {
    if (isMainFrame) setTimeout(load, RELOAD_MS)
  })

  const sender = new NdiFrameSender(win, config.apiBase, config.stageId, config.sourceName)
  process.on('message', (message) => {
    if (message === 'stop') void sender.stop().finally(() => app.exit(0))
  })

  load()
  sender.start()
}

// Pas d'attente au niveau du module : Electron n'est prêt qu'une fois le module d'entrée terminé.
void app.whenReady().then(run)
