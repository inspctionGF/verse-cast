import { app, BrowserWindow, dialog, ipcMain, screen } from 'electron'
import { spawn, type ChildProcess } from 'node:child_process'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync, mkdirSync, createWriteStream } from 'node:fs'
import {
  VERSE_CAST_API_PORT,
  VERSE_CAST_CONTROL_PORT,
  VERSE_CAST_RENDERER_PORT,
} from '@verse-cast/shared'
import { StageOutputController } from './stage-output-controller.js'
import { PastorMonitorController } from './pastor-monitor-controller.js'
import { listInstalledFonts } from './system-fonts.js'
import { hasExternalDisplay, listDesktopDisplays } from './displays.js'
import { applyNdiAutoStart, getDesktopNdiInfo, reportNdiInfoToServer } from './ndi/desktop-api.js'
import { installApplicationMenu, getDesktopMenuSections, runDesktopMenuAction } from './menu.js'
import { resolveAppIconPath } from './app-icon.js'
import {
  initDesktopUpdater,
  registerDesktopUpdaterIpc,
  checkForAppUpdates,
} from './updater.js'

const INTEGRATED_TITLE_BAR_HEIGHT = 40

const APP_TITLE_BAR_THEMES = {
  dark: {
    backgroundColor: '#0b1529',
    overlay: {
      color: '#0a1224',
      symbolColor: '#e8ecf4',
    },
  },
  light: {
    backgroundColor: '#f7f2ea',
    overlay: {
      color: '#f2ece4',
      symbolColor: '#1c2438',
    },
  },
} as const

function applyControlTitleBarTheme(theme: 'light' | 'dark'): void {
  if (!controlWindow || controlWindow.isDestroyed() || !useIntegratedTitleBar) return
  const palette = APP_TITLE_BAR_THEMES[theme]
  controlWindow.setBackgroundColor(palette.backgroundColor)
  controlWindow.setTitleBarOverlay({
    ...palette.overlay,
    height: INTEGRATED_TITLE_BAR_HEIGHT,
  })
}

const __dirname = dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT ?? VERSE_CAST_API_PORT)
const skipServer = process.env.VERSE_CAST_SKIP_SERVER === '1'
const CONTROL_DEV_PORT = Number(process.env.VERSE_CAST_CONTROL_PORT ?? VERSE_CAST_CONTROL_PORT)
const RENDERER_DEV_PORT = Number(process.env.VERSE_CAST_RENDERER_PORT ?? VERSE_CAST_RENDERER_PORT)
const openOutputWindow =
  process.env.VERSE_CAST_OUTPUT_ONLY === '1' || process.env.VERSE_CAST_OPEN_OUTPUT === '1'

let controlWindow: BrowserWindow | null = null
let splashWindow: BrowserWindow | null = null
let stageOutputs: StageOutputController | null = null
let pastorMonitor: PastorMonitorController | null = null
let serverProcess: ChildProcess | null = null
let isQuitting = false
let pendingQuitResolver: ((confirmed: boolean) => void) | null = null

const nativeQuitDialogOptions = {
  type: 'question' as const,
  title: 'Quitter VerseCast',
  message: 'Voulez-vous vraiment quitter VerseCast ?',
  detail: 'La diffusion et le serveur local seront arrêtés.',
  buttons: ['Annuler', 'Quitter'],
  defaultId: 0,
  cancelId: 0,
  noLink: true,
}

async function showNativeQuitDialog(parent?: BrowserWindow | null): Promise<boolean> {
  const parentWindow = parent && !parent.isDestroyed() ? parent : null
  const { response } = parentWindow
    ? await dialog.showMessageBox(parentWindow, nativeQuitDialogOptions)
    : await dialog.showMessageBox(nativeQuitDialogOptions)
  return response === 1
}

function getQuitDialogWindow(): BrowserWindow | null {
  if (controlWindow && !controlWindow.isDestroyed()) return controlWindow
  return null
}

async function showCustomQuitDialog(): Promise<boolean> {
  const win = getQuitDialogWindow()
  if (!win || win.webContents.isLoading()) {
    return showNativeQuitDialog(win)
  }

  return new Promise<boolean>((resolve) => {
    if (pendingQuitResolver) {
      pendingQuitResolver(false)
    }
    pendingQuitResolver = resolve
    win.webContents.send('desktop:show-quit-dialog')
  })
}

async function requestQuit(parent?: BrowserWindow | null): Promise<void> {
  const confirmed = getQuitDialogWindow()
    ? await showCustomQuitDialog()
    : await showNativeQuitDialog(parent)

  if (confirmed) {
    isQuitting = true
    app.quit()
  }
}

function forceQuit(): void {
  isQuitting = true
  app.quit()
}

function attachMainWindowCloseGuard(win: BrowserWindow): void {
  win.on('close', (event) => {
    if (isQuitting) return
    event.preventDefault()
    void requestQuit(win)
  })
}

const useIntegratedTitleBar = process.platform !== 'darwin'

registerDesktopUpdaterIpc(() => controlWindow)

ipcMain.handle('desktop:menu-sections', () => getDesktopMenuSections())

ipcMain.handle('desktop:menu-run', (_event, actionId: string) => {
  runDesktopMenuAction(actionId)
})

ipcMain.handle('desktop:quit-dialog-result', (_event, confirmed: boolean) => {
  const resolver = pendingQuitResolver
  pendingQuitResolver = null
  resolver?.(confirmed)
})

ipcMain.handle('desktop:set-app-theme', (_event, theme: unknown) => {
  if (theme !== 'light' && theme !== 'dark') return
  applyControlTitleBarTheme(theme)
})

ipcMain.handle('desktop:ndi-get-info', () => getDesktopNdiInfo())

ipcMain.handle('desktop:ndi-stop', async () => {
  const apiBase = `http://localhost:${PORT}`
  try {
    await fetch(`${apiBase}/api/ndi`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: false }),
    })
  } catch {
    // Ignorer.
  }
  const outputs = await ensureStageOutputs().catch(() => null)
  await outputs?.syncFromServer()
})

ipcMain.handle('desktop:ndi-restart', async () => {
  const outputs = await ensureStageOutputs()
  await outputs.restartNdi()
})

function notifyDisplaysChanged(): void {
  if (!controlWindow || controlWindow.isDestroyed()) return
  controlWindow.webContents.send('desktop:displays-changed', {
    displays: listDesktopDisplays(),
    hasExternal: hasExternalDisplay(),
  })
}

ipcMain.handle('desktop:displays-list', () => ({
  displays: listDesktopDisplays(),
  hasExternal: hasExternalDisplay(),
}))

ipcMain.handle('desktop:list-installed-fonts', async () => listInstalledFonts())

ipcMain.handle(
  'desktop:stage-project',
  async (_event, payload: { stageId?: unknown; displayId?: unknown }) => {
    if (typeof payload?.stageId !== 'string') {
      return { ok: false as const }
    }
    const outputs = await ensureStageOutputs()
    const displayId =
      payload.displayId === null || payload.displayId === undefined
        ? null
        : String(payload.displayId)
    if (displayId) {
      await outputs.projectStageToDisplay(payload.stageId, displayId)
    } else {
      await outputs.stopStageProjection(payload.stageId)
    }
    notifyDisplaysChanged()
    return { ok: true as const }
  },
)

function installDisplayListeners(): void {
  screen.on('display-added', notifyDisplaysChanged)
  screen.on('display-removed', notifyDisplaysChanged)
  screen.on('display-metrics-changed', notifyDisplaysChanged)
}

function getApiBase(): string {
  return `http://localhost:${PORT}`
}

function createStageOutputController(): StageOutputController {
  return new StageOutputController({
    apiBase: getApiBase(),
    getOutputBaseUrl: getOutputUrl,
    getParentWindow: () =>
      controlWindow && !controlWindow.isDestroyed() ? controlWindow : null,
    waitForUrl,
  })
}

async function clearPersistedStageProjections(apiBase: string): Promise<void> {
  if (process.env.VERSE_CAST_OUTPUT_ONLY === '1') return
  try {
    const response = await fetch(`${apiBase}/api/stages`)
    if (!response.ok) return
    const payload = (await response.json()) as {
      registry?: { stages?: Array<{ id: string; electron?: { displayId?: string | null } }> }
    }
    for (const stage of payload.registry?.stages ?? []) {
      if (!stage.electron?.displayId) continue
      await fetch(`${apiBase}/api/stages/${stage.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ electron: { displayId: null } }),
      })
    }
  } catch {
    // Serveur pas encore prêt.
  }
}

async function ensureStageOutputs(): Promise<StageOutputController> {
  if (!stageOutputs) {
    stageOutputs = createStageOutputController()
    stageOutputs.start()
  }
  await stageOutputs.syncFromServer()
  return stageOutputs
}

async function startStageOutputs(): Promise<void> {
  await ensureStageOutputs()
  if (process.env.VERSE_CAST_OUTPUT_ONLY === '1') {
    await stageOutputs!.openStageById('main')
    const primary = stageOutputs!.getPrimaryWindow()
    if (primary) attachMainWindowCloseGuard(primary)
  }
}

async function ensureOutputWindow(): Promise<void> {
  const outputs = await ensureStageOutputs()
  try {
    const response = await fetch(`${getApiBase()}/api/stages`)
    if (!response.ok) return
    const payload = (await response.json()) as {
      registry?: { stages?: Array<{ id: string }>; previewStageId?: string }
    }
    const registry = payload.registry
    const stageId =
      registry?.previewStageId ??
      registry?.stages?.find((stage) => stage.id === 'obs-stream')?.id ??
      registry?.stages?.[0]?.id
    if (stageId) {
      await outputs.openStageById(stageId)
    }
  } catch {
    await outputs.openStageById('main')
  }
}

function hideOutputWindow(): void {
  stageOutputs?.hideAllStages()
}

function reloadOutputWindows(): void {
  stageOutputs?.reloadAll()
}

function openPreferencesModal(section = 'ndi'): void {
  if (!controlWindow || controlWindow.isDestroyed()) return
  controlWindow.show()
  controlWindow.focus()
  controlWindow.webContents.send('desktop:open-preferences', section)
}

function getResourcesRoot(): string {
  if (app.isPackaged) {
    return process.resourcesPath
  }
  return join(__dirname, '..', '..', '..')
}

function getControlUrl(): string {
  if (process.env.VERSE_CAST_CONTROL_URL) {
    return process.env.VERSE_CAST_CONTROL_URL
  }
  if (skipServer) {
    return `http://localhost:${CONTROL_DEV_PORT}/`
  }
  return `http://localhost:${PORT}/`
}

function getOutputUrl(): string {
  if (process.env.VERSE_CAST_OUTPUT_URL) {
    return process.env.VERSE_CAST_OUTPUT_URL
  }
  if (skipServer) {
    return `http://localhost:${RENDERER_DEV_PORT}/output/?transparent=1`
  }
  return `http://localhost:${PORT}/output/?transparent=1`
}

function getMonitorUrl(stageId = 'main'): string {
  const base = getControlUrl()
  const root = base.replace(/\/?$/, '')
  return `${root}/monitor?stage=${encodeURIComponent(stageId)}`
}

function ensurePastorMonitor(): PastorMonitorController {
  if (!pastorMonitor) {
    pastorMonitor = new PastorMonitorController({
      getMonitorUrl,
      waitForUrl,
    })
  }
  return pastorMonitor
}

async function showPastorMonitor(stageId = 'main'): Promise<void> {
  await ensurePastorMonitor().show(stageId)
}

function hidePastorMonitor(): void {
  pastorMonitor?.hide()
}

function reloadPastorMonitor(): void {
  pastorMonitor?.reload()
}

async function waitForUrl(url: string, attempts = 60): Promise<boolean> {
  for (let index = 0; index < attempts; index += 1) {
    try {
      const response = await fetch(url, { method: 'GET' })
      if (response.ok) return true
    } catch {
      // Serveur pas encore prêt.
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  return false
}

async function waitForHealth(): Promise<boolean> {
  return waitForUrl(`http://localhost:${PORT}/api/health`)
}

function buildServerEnv(): NodeJS.ProcessEnv {
  const resourcesRoot = getResourcesRoot()
  const userData = app.getPath('userData')
  const dbPath = join(resourcesRoot, 'data', 'bible.sqlite')
  const agendasPath = join(userData, 'agendas')
  const assetsPath = join(userData, 'assets')

  mkdirSync(agendasPath, { recursive: true })
  mkdirSync(assetsPath, { recursive: true })

  return {
    ...process.env,
    PORT: String(PORT),
    HOST: '0.0.0.0',
    VERSE_CAST_ROOT: resourcesRoot,
    BIBLE_DB_PATH: dbPath,
    SETTINGS_PATH: join(userData, 'settings.json'),
    ASSETS_PATH: assetsPath,
    AGENDAS_PATH: agendasPath,
    CONTROL_DIST: join(resourcesRoot, 'control'),
    RENDERER_DIST: join(resourcesRoot, 'renderer'),
    NODE_PATH: join(resourcesRoot, 'node_modules'),
  }
}

function getServerLogPath(): string {
  try {
    const userData = app.getPath('userData')
    return join(userData, 'server.log')
  } catch {
    return join(app.getPath('temp'), 'versecast-server.log')
  }
}

function appendServerLog(line: string): void {
  const logPath = getServerLogPath()
  try {
    mkdirSync(dirname(logPath), { recursive: true })
    const stream = createWriteStream(logPath, { flags: 'a' })
    stream.write(`[${new Date().toISOString()}] ${line}\n`)
    stream.end()
  } catch {
    // Ignorer les erreurs de journalisation.
  }
}

function pipeServerOutput(output: NodeJS.ReadableStream | null, label: 'stdout' | 'stderr'): void {
  output?.on('data', (chunk: Buffer | string) => {
    const text = String(chunk).trimEnd()
    if (!text) return
    for (const line of text.split('\n')) {
      console.log(`[verse-cast:server:${label}] ${line}`)
      appendServerLog(`${label}: ${line}`)
    }
  })
}

async function notifyServerFailure(message: string, detail?: string): Promise<void> {
  appendServerLog(`failure: ${message}${detail ? ` — ${detail}` : ''}`)
  const parent = controlWindow && !controlWindow.isDestroyed() ? controlWindow : null
  if (parent) {
    await dialog.showMessageBox(parent, {
      type: 'error',
      title: 'Serveur VerseCast indisponible',
      message,
      detail,
      buttons: ['OK'],
    })
    return
  }
  dialog.showErrorBox('Serveur VerseCast indisponible', detail ? `${message}\n\n${detail}` : message)
}

async function startEmbeddedServer(): Promise<void> {
  if (skipServer) return

  const resourcesRoot = getResourcesRoot()
  const dbPath = join(resourcesRoot, 'data', 'bible.sqlite')
  const logPath = getServerLogPath()
  appendServerLog(`startup: userData=${app.getPath('userData')} resourcesRoot=${resourcesRoot} dbPath=${dbPath} dbExists=${existsSync(dbPath)} logPath=${logPath}`)

  if (app.isPackaged && !existsSync(dbPath)) {
    await dialog.showErrorBox(
      'VerseCast NDI',
      'Base biblique introuvable. Réinstallez l\'application ou contactez le support.',
    )
    forceQuit()
    return
  }

  if (!app.isPackaged) {
    process.env.PORT = String(PORT)
    const monorepoRoot = join(__dirname, '..', '..', '..')
    process.chdir(monorepoRoot)
    const { startServer } = await import('@verse-cast/server/app')
    await startServer({ port: PORT, host: '0.0.0.0' })
    return
  }

  const serverEntry = join(resourcesRoot, 'server', 'index.js')
  serverProcess = spawn(process.execPath, [serverEntry], {
    env: {
      ...buildServerEnv(),
      ELECTRON_RUN_AS_NODE: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })

  pipeServerOutput(serverProcess.stdout, 'stdout')
  pipeServerOutput(serverProcess.stderr, 'stderr')

  serverProcess.on('exit', (code) => {
    if (!code || isQuitting) return
    console.error(`Serveur VerseCast arrêté (code ${code})`)
    appendServerLog(`exit: code ${code}`)
    void notifyServerFailure(
      'Le serveur local VerseCast s\'est arrêté de façon inattendue.',
      `Consultez le journal : ${getServerLogPath()}`,
    )
  })

  const ready = await waitForHealth()
  if (!ready) {
    const logPath = getServerLogPath()
    await notifyServerFailure(
      'Le serveur VerseCast n\'a pas démarré à temps.',
      `Vérifiez que le port ${PORT} est libre. Journal : ${logPath}`,
    )
    throw new Error('Le serveur VerseCast n\'a pas démarré à temps.')
  }
}

function getPreloadPath(): string {
  return join(__dirname, '..', 'preload.cjs')
}

function reloadControlWindow(): void {
  controlWindow?.webContents.reload()
}

const SPLASH_LOGO_SVG = `<svg viewBox="0 0 720 720" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path fill="#0b0baa" stroke="#ffffff" stroke-width="10" stroke-miterlimit="10" d="M669.3,360.2c0-270.6-38.7-309.3-309.3-309.3-270.6,0-309.3,38.7-309.3,309.3v-.4c0,270.6,38.7,309.3,309.3,309.3,270.6,0,309.3-38.7,309.3-309.3"/>
  <path fill="#f4c464" d="M366,166.1l-104.5,202.1h-101l-37-202.1h64.1l28.3,144.9-33.8,10.1h35.8l77.4-155h70.7Z"/>
  <path fill="#f4c464" d="M403.8,213.1l33.8,10.1-17.9,89.8c-.4,2.1,0,4,1.4,5.6,1.3,1.6,3.1,2.5,5.2,2.5h79.1c3.5,0,5.7-1.8,6.6-5.5l2.9-14.7h60.6l-8.1,40.1c-1.5,8.1-5.4,14.6-11.5,19.6-6.2,5-13.3,7.5-21.4,7.5h-150.4c-4.6,0-8.9-1-13-2.9-4-1.9-7.4-4.6-10.1-7.9-2.7-3.4-4.6-7.2-5.8-11.4-1.2-4.2-1.3-8.7-.3-13.3l28-139.4c1.5-8.1,5.4-14.6,11.5-19.6,6.2-5,13.3-7.5,21.4-7.5h147c5.2,0,10.1,1.1,14.6,3.3,4.5,2.2,8.3,5.2,11.4,8.9,3.1,3.8,5.3,8,6.6,12.8,1.3,4.8,1.4,9.8.3,15l-5.5,27.1h-60.6l2.6-12.1c.4-2.1-.1-4-1.4-5.6-1.3-1.6-3.1-2.5-5.2-2.5h-121.8Z"/>
</svg>`

function buildSplashHtml(): string {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  @import url('https://fonts.bunny.net/css?family=dm-sans:400,500,600,700');
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body {
    width: 100%;
    height: 100%;
    background: transparent;
    overflow: hidden;
    font-family: 'DM Sans', system-ui, -apple-system, sans-serif;
    -webkit-user-select: none;
    user-select: none;
    cursor: default;
  }
  .vc-splash {
    position: relative;
    width: 100vw;
    height: 100vh;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 38px 40px 34px;
    border-radius: 22px;
    background:
      radial-gradient(120% 120% at 12% 0%, #16284a 0%, #0b1529 52%, #070e1d 100%);
    border: 1px solid rgba(212, 160, 84, 0.16);
    box-shadow: 0 28px 70px rgba(0, 0, 0, 0.55);
    overflow: hidden;
    opacity: 0;
    transform: scale(0.985);
    transition: opacity 360ms ease, transform 360ms ease;
    -webkit-app-region: drag;
  }
  .vc-splash.vc-show { opacity: 1; transform: scale(1); }
  .vc-splash.vc-hide { opacity: 0; transform: scale(0.99); }
  .vc-glow {
    position: absolute;
    width: 320px;
    height: 320px;
    top: -120px;
    right: -90px;
    background: radial-gradient(circle, rgba(212, 160, 84, 0.22) 0%, rgba(212, 160, 84, 0) 70%);
    filter: blur(6px);
    pointer-events: none;
    animation: vc-float 6s ease-in-out infinite;
  }
  @keyframes vc-float {
    0%, 100% { transform: translateY(0) scale(1); }
    50% { transform: translateY(16px) scale(1.06); }
  }
  .vc-head {
    display: flex;
    align-items: center;
    gap: 18px;
    position: relative;
    z-index: 1;
  }
  .vc-logo-ring {
    position: relative;
    width: 76px;
    height: 76px;
    flex: 0 0 auto;
    display: grid;
    place-items: center;
  }
  .vc-logo-ring::before {
    content: '';
    position: absolute;
    inset: -6px;
    border-radius: 50%;
    border: 2px solid transparent;
    border-top-color: #d4a054;
    border-right-color: rgba(212, 160, 84, 0.35);
    animation: vc-spin 1.1s linear infinite;
  }
  .vc-logo-ring svg {
    width: 60px;
    height: 60px;
    border-radius: 16px;
    box-shadow: 0 6px 18px rgba(11, 11, 170, 0.4);
  }
  @keyframes vc-spin { to { transform: rotate(360deg); } }
  .vc-title-block { text-align: left; }
  .vc-title {
    font-size: 30px;
    font-weight: 700;
    letter-spacing: -0.5px;
    color: #f4f7fc;
    line-height: 1.05;
  }
  .vc-title b { color: #d4a054; font-weight: 700; }
  .vc-subtitle {
    margin-top: 6px;
    font-size: 13.5px;
    font-weight: 500;
    color: #9fb0cc;
    letter-spacing: 0.2px;
  }
  .vc-foot { position: relative; z-index: 1; text-align: left; }
  .vc-bar {
    position: relative;
    height: 4px;
    width: 100%;
    border-radius: 999px;
    background: rgba(159, 176, 204, 0.16);
    overflow: hidden;
  }
  .vc-bar::after {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    height: 100%;
    width: 40%;
    border-radius: 999px;
    background: linear-gradient(90deg, rgba(212, 160, 84, 0) 0%, #d4a054 50%, rgba(212, 160, 84, 0) 100%);
    animation: vc-slide 1.4s ease-in-out infinite;
  }
  @keyframes vc-slide {
    0% { left: -45%; }
    100% { left: 105%; }
  }
  .vc-status-row {
    display: flex;
    align-items: center;
    gap: 9px;
    margin-top: 16px;
  }
  .vc-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #d4a054;
    box-shadow: 0 0 0 0 rgba(212, 160, 84, 0.55);
    animation: vc-pulse 1.6s ease-out infinite;
    flex: 0 0 auto;
  }
  @keyframes vc-pulse {
    0% { box-shadow: 0 0 0 0 rgba(212, 160, 84, 0.5); }
    70% { box-shadow: 0 0 0 8px rgba(212, 160, 84, 0); }
    100% { box-shadow: 0 0 0 0 rgba(212, 160, 84, 0); }
  }
  #vc-splash-status {
    font-size: 13px;
    font-weight: 500;
    color: #c2d0e6;
    letter-spacing: 0.2px;
    transition: opacity 200ms ease;
  }
</style>
</head>
<body>
  <div class="vc-splash" id="vc-splash">
    <div class="vc-glow"></div>
    <div class="vc-head">
      <div class="vc-logo-ring">${SPLASH_LOGO_SVG}</div>
      <div class="vc-title-block">
        <div class="vc-title">Verse<b>Cast</b></div>
        <div class="vc-subtitle">Régie de versets pour le direct</div>
      </div>
    </div>
    <div class="vc-foot">
      <div class="vc-bar"></div>
      <div class="vc-status-row">
        <span class="vc-dot"></span>
        <span id="vc-splash-status">Initialisation…</span>
      </div>
    </div>
  </div>
  <script>
    requestAnimationFrame(() => {
      document.getElementById('vc-splash').classList.add('vc-show');
    });
  </script>
</body>
</html>`
}

function createSplashWindow(): BrowserWindow {
  const splash = new BrowserWindow({
    width: 520,
    height: 320,
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    center: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    backgroundColor: '#00000000',
    hasShadow: false,
    title: 'VerseCast',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  })

  splash.once('ready-to-show', () => {
    if (!splash.isDestroyed()) {
      splash.show()
    }
  })

  void splash.loadURL(
    `data:text/html;charset=utf-8,${encodeURIComponent(buildSplashHtml())}`,
  )

  splash.on('closed', () => {
    if (splashWindow === splash) {
      splashWindow = null
    }
  })

  splashWindow = splash
  return splash
}

function setSplashStatus(text: string): void {
  if (!splashWindow || splashWindow.isDestroyed()) return
  const payload = JSON.stringify(text)
  splashWindow.webContents
    .executeJavaScript(
      `(() => { const el = document.getElementById('vc-splash-status'); if (el) el.textContent = ${payload}; })();`,
    )
    .catch(() => {
      /* la fenêtre splash a pu être fermée entre-temps */
    })
}

async function closeSplashWindow(): Promise<void> {
  const splash = splashWindow
  if (!splash || splash.isDestroyed()) {
    splashWindow = null
    return
  }

  try {
    await splash.webContents.executeJavaScript(
      `(() => { const el = document.getElementById('vc-splash'); if (el) el.classList.add('vc-hide'); })();`,
    )
  } catch {
    /* ignore : on ferme malgré tout */
  }

  await new Promise((resolve) => setTimeout(resolve, 320))

  if (!splash.isDestroyed()) {
    splash.destroy()
  }
  splashWindow = null
}

async function createControlWindow(): Promise<void> {
  const controlUrl = getControlUrl()
  const preloadPath = getPreloadPath()

  if (!existsSync(preloadPath)) {
    console.error(`Script preload introuvable : ${preloadPath}`)
  }

  const appIcon = resolveAppIconPath()

  controlWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: APP_TITLE_BAR_THEMES.dark.backgroundColor,
    title: 'VerseCast — Contrôle',
    ...(appIcon ? { icon: appIcon } : {}),
    show: false,
    autoHideMenuBar: true,
    ...(useIntegratedTitleBar
      ? {
          titleBarStyle: 'hidden' as const,
          titleBarOverlay: {
            ...APP_TITLE_BAR_THEMES.dark.overlay,
            height: INTEGRATED_TITLE_BAR_HEIGHT,
          },
        }
      : {}),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
      preload: preloadPath,
    },
  })

  if (useIntegratedTitleBar) {
    controlWindow.setMenuBarVisibility(false)
  }

  const ready = await waitForUrl(controlUrl)
  if (!ready) {
    console.error(`Impossible de joindre le panneau opérateur : ${controlUrl}`)
  }

  await controlWindow.loadURL(controlUrl)

  if (useIntegratedTitleBar) {
    await controlWindow.webContents.insertCSS(`
      :root { --vc-titlebar-height: ${INTEGRATED_TITLE_BAR_HEIGHT}px; }
    `)
  }

  controlWindow.show()
  controlWindow.focus()

  void closeSplashWindow()

  attachMainWindowCloseGuard(controlWindow)

  controlWindow.on('closed', () => {
    controlWindow = null
  })
}

async function createWindows(): Promise<void> {
  if (process.env.VERSE_CAST_OUTPUT_ONLY === '1') {
    await startStageOutputs()
    return
  }

  await createControlWindow()

  if (openOutputWindow) {
    await startStageOutputs()
    controlWindow?.focus()
  }
}

app.whenReady().then(async () => {
  try {
    if (process.env.VERSE_CAST_OUTPUT_ONLY !== '1') {
      createSplashWindow()
    }

    installApplicationMenu({
      apiPort: PORT,
      getResourcesRoot,
      getControlWindow: () => controlWindow,
      getOutputWindow: () => stageOutputs?.getPrimaryWindow() ?? null,
      getPastorMonitorWindow: () => pastorMonitor?.getWindow() ?? null,
      showOutputWindow: ensureOutputWindow,
      hideOutputWindow,
      showPastorMonitor: () => {
        void showPastorMonitor()
      },
      hidePastorMonitor,
      reloadPastorMonitor,
      reloadControl: reloadControlWindow,
      reloadOutput: reloadOutputWindows,
      openPreferences: () => openPreferencesModal('general'),
      openAbout: () => openPreferencesModal('about'),
      checkForUpdates: () => {
        openPreferencesModal('about')
        void checkForAppUpdates()
      },
      requestQuit: () => {
        void requestQuit(controlWindow ?? BrowserWindow.getFocusedWindow())
      },
    })

    setSplashStatus('Démarrage du serveur…')
    await startEmbeddedServer()
    const apiBase = `http://localhost:${PORT}`
    if (skipServer) {
      const ready = await waitForHealth()
      if (!ready) {
        console.warn('[verse-cast] API indisponible au démarrage — le NDI sera synchronisé dès que le serveur répondra.')
      }
    }
    setSplashStatus('Préparation du NDI…')
    await reportNdiInfoToServer(apiBase)
    await clearPersistedStageProjections(apiBase)
    await applyNdiAutoStart(apiBase)
    setSplashStatus('Chargement de l\'interface…')
    await createWindows()
    await closeSplashWindow()
    initDesktopUpdater(() => controlWindow)
    await startStageOutputs()
    installDisplayListeners()
  } catch (error) {
    console.error('Erreur au démarrage VerseCast Desktop:', error)
    await closeSplashWindow()
    forceQuit()
  }
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    if (serverProcess) {
      serverProcess.kill()
    }
    if (!isQuitting) {
      isQuitting = true
    }
    app.quit()
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    void createWindows()
  }
})

app.on('before-quit', (event) => {
  if (!isQuitting) {
    event.preventDefault()
    void requestQuit(controlWindow ?? BrowserWindow.getFocusedWindow())
    return
  }

  stageOutputs?.stop()
  stageOutputs = null
  if (pastorMonitor?.getWindow() && !pastorMonitor.getWindow()?.isDestroyed()) {
    pastorMonitor.getWindow()?.destroy()
  }
  pastorMonitor = null
  if (serverProcess) {
    serverProcess.kill()
  }
})
