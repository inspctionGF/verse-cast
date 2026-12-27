import { BrowserWindow, screen } from 'electron'
import { listDesktopDisplays } from './displays.js'

const DURATION_MS = 4000
const WIDTH = 420
const HEIGHT = 300

let windows: BrowserWindow[] = []
let timer: NodeJS.Timeout | null = null

function closeAll(): void {
  if (timer) clearTimeout(timer)
  timer = null
  for (const win of windows) {
    if (!win.isDestroyed()) win.destroy()
  }
  windows = []
}

const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`)

const page = (number: number, name: string) => `<!doctype html><html lang="fr"><head><meta charset="UTF-8"><style>
body{margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#0b1529;color:#fff;font-family:"Segoe UI",system-ui,sans-serif;text-align:center}
strong{font-size:170px;line-height:1;font-weight:700}
span{max-width:90%;margin-top:12px;overflow:hidden;font-size:24px;text-overflow:ellipsis;white-space:nowrap}
</style></head><body><strong>${number}</strong><span>${escapeHtml(name)}</span></body></html>`

/** Montre quelques secondes, au centre de chaque écran, le numéro que la régie lui donne. */
export function identifyDisplays(): void {
  closeAll()
  const displays = screen.getAllDisplays()
  for (const { id, number, name } of listDesktopDisplays()) {
    const area = displays.find((display) => String(display.id) === id)?.bounds
    if (!area) continue
    const win = new BrowserWindow({
      x: Math.round(area.x + (area.width - WIDTH) / 2),
      y: Math.round(area.y + (area.height - HEIGHT) / 2),
      width: WIDTH,
      height: HEIGHT,
      frame: false,
      resizable: false,
      focusable: false,
      skipTaskbar: true,
      show: false,
      backgroundColor: '#0b1529',
      webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true },
    })
    windows.push(win)
    // Au-dessus des projections, qui sont en plein écran.
    win.setAlwaysOnTop(true, 'screen-saver')
    win.setIgnoreMouseEvents(true)
    win.once('ready-to-show', () => win.showInactive())
    win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(page(number, name))}`).catch(() => undefined)
  }
  timer = setTimeout(closeAll, DURATION_MS)
}
