import { autoUpdater as nativeUpdater, app, BrowserWindow, dialog, ipcMain, screen, shell } from 'electron'
import { spawn, type ChildProcess } from 'node:child_process'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync, mkdirSync, createWriteStream, readdirSync, readFileSync } from 'node:fs'
import {
  VERSE_CAST_API_PORT,
  VERSE_CAST_CONTROL_PORT,
  VERSE_CAST_RENDERER_PORT,
} from '@verse-cast/shared'
import { StageOutputController } from './stage-output-controller.js'
import { PastorMonitorController } from './pastor-monitor-controller.js'
import { listInstalledFonts } from './system-fonts.js'
import { identifyDisplays } from './display-identifier.js'
import { hasExternalDisplay, listDesktopDisplays } from './displays.js'
import { applyNdiAutoStart, getDesktopNdiInfo, reportNdiInfoToServer } from './ndi/desktop-api.js'
import { installApplicationMenu, getDesktopMenuSections, runDesktopMenuAction } from './menu.js'
import { resolveAppIconPath } from './app-icon.js'
import { BackgroundMode } from './background-mode.js'
import { createServerWatchdog, type ServerWatchdog } from './server-watchdog.js'
import { findServiceFile, ServiceFiles } from './service-files.js'
import {
  initDesktopUpdater,
  registerDesktopUpdaterIpc,
  checkForAppUpdates,
} from './updater.js'
import {
  SPLASH_SIZE,
  SPLASH_TIMING,
  buildSplashHtml,
} from './splash.js'
import { describeBible, describeNdi, describeOutputs, describeSongs } from './splash-status.js'

const INTEGRATED_TITLE_BAR_HEIGHT = 40

const APP_TITLE_BAR_THEMES = {
  dark: {
    backgroundColor: '#0b1529',
    overlay: {
      color: '#00000000',
      symbolColor: '#e8ecf4',
    },
  },
  light: {
    backgroundColor: '#ece7d9',
    overlay: {
      color: '#00000000',
      symbolColor: '#201d15',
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
const SERVER_RESTART_DELAYS_MS = [1000, 2000, 4000]
const SERVER_RESTART_HEALTH_ATTEMPTS = 20
const SERVER_RESTART_HEALTH_INTERVAL_MS = 500
const SERVER_STABLE_MS = 30_000

let controlWindow: BrowserWindow | null = null
let docsWindow: BrowserWindow | null = null
let splashWindow: BrowserWindow | null = null
let stageOutputs: StageOutputController | null = null
let pastorMonitor: PastorMonitorController | null = null
let serverProcess: ChildProcess | null = null
let serverWatchdog: ServerWatchdog | null = null
let isQuitting = false
let startupDone = false
/** Lancé par le système sans fenêtre ; un double-clic pendant le démarrage l'annule. */
let startHidden = false

const serviceFiles = new ServiceFiles({
  apiBase: `http://localhost:${PORT}`,
  getControlWindow: () => controlWindow,
})

const background = new BackgroundMode({
  getWindow: () => controlWindow,
  quit: () => void requestQuit(controlWindow),
})

// Une seule régie à la fois : un second lancement lui transmet son fichier. La sortie seule n'est pas concernée.
const isPrimaryInstance = process.env.VERSE_CAST_OUTPUT_ONLY === '1' || app.requestSingleInstanceLock()
if (!isPrimaryInstance) app.exit(0)

const launchFile = findServiceFile(process.argv, process.cwd())
if (launchFile) serviceFiles.open(launchFile)

app.on('second-instance', (_event, argv, cwd) => {
  const file = findServiceFile(argv, cwd)
  if (file) {
    serviceFiles.open(file)
    return
  }
  if (startupDone) background.show()
  else startHidden = false
})

// macOS transmet un double-clic par cet événement, parfois avant que l'application soit prête.
app.on('open-file', (event, path) => {
  event.preventDefault()
  serviceFiles.open(path)
})

ipcMain.handle('desktop:service-file-take', () => serviceFiles.take())
type QuitChoice = 'cancel' | 'background' | 'quit'
let pendingQuitResolver: ((choice: QuitChoice) => void) | null = null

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

async function showNativeQuitDialog(parent?: BrowserWindow | null): Promise<QuitChoice> {
  const parentWindow = parent && !parent.isDestroyed() && parent.isVisible() ? parent : null
  const { response } = parentWindow
    ? await dialog.showMessageBox(parentWindow, nativeQuitDialogOptions)
    : await dialog.showMessageBox(nativeQuitDialogOptions)
  return response === 1 ? 'quit' : 'cancel'
}

function getQuitDialogWindow(): BrowserWindow | null {
  if (controlWindow && !controlWindow.isDestroyed()) return controlWindow
  return null
}

async function showCustomQuitDialog(): Promise<QuitChoice> {
  const win = getQuitDialogWindow()
  // Régie masquée : sa question resterait invisible.
  if (!win || win.webContents.isLoading() || !win.isVisible() || win.isMinimized()) {
    return showNativeQuitDialog(win)
  }

  return new Promise<QuitChoice>((resolve) => {
    if (pendingQuitResolver) {
      pendingQuitResolver('cancel')
    }
    pendingQuitResolver = resolve
    win.webContents.send('desktop:show-quit-dialog')
  })
}

async function requestQuit(parent?: BrowserWindow | null): Promise<void> {
  const choice = getQuitDialogWindow()
    ? await showCustomQuitDialog()
    : await showNativeQuitDialog(parent)

  if (choice === 'background') background.hide()
  if (choice === 'quit') {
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
    if (win === controlWindow && background.closesToTray) background.hide()
    else void requestQuit(win)
  })
}

const useIntegratedTitleBar = process.platform !== 'darwin'

registerDesktopUpdaterIpc(() => controlWindow)

ipcMain.handle('desktop:menu-sections', () => getDesktopMenuSections())

ipcMain.handle('desktop:menu-run', (_event, actionId: string) => {
  runDesktopMenuAction(actionId)
})

ipcMain.handle('desktop:quit-dialog-result', (_event, choice: unknown) => {
  const resolver = pendingQuitResolver
  pendingQuitResolver = null
  resolver?.(choice === 'quit' || choice === 'background' ? choice : 'cancel')
})

ipcMain.handle('desktop:background-get', () => background.state())

ipcMain.handle('desktop:background-set', (_event, patch: unknown) => background.update(patch))

ipcMain.handle('desktop:set-app-theme', (_event, theme: unknown) => {
  if (theme !== 'light' && theme !== 'dark') return
  applyControlTitleBarTheme(theme)
})

ipcMain.handle('desktop:open-docs', () => {
  openDocsWindow()
})

ipcMain.handle('desktop:pick-folder', async (event, options: unknown) => {
  const { defaultPath, title } = (options ?? {}) as { defaultPath?: unknown; title?: unknown }
  const win = BrowserWindow.fromWebContents(event.sender) ?? controlWindow
  const dialogOptions = {
    title: typeof title === 'string' && title.trim() ? title : 'Choisir un dossier',
    ...(typeof defaultPath === 'string' && defaultPath.trim() ? { defaultPath: defaultPath.trim() } : {}),
    properties: ['openDirectory' as const, 'createDirectory' as const],
  }
  const result = win && !win.isDestroyed() ? await dialog.showOpenDialog(win, dialogOptions) : await dialog.showOpenDialog(dialogOptions)
  return result.canceled ? null : (result.filePaths[0] ?? null)
})

ipcMain.handle('desktop:open-folder', async (_event, path: unknown) => {
  if (typeof path !== 'string' || !path.trim()) return false
  return (await shell.openPath(path.trim())) === ''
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

ipcMain.handle('desktop:displays-identify', () => identifyDisplays())

ipcMain.handle('desktop:stage-project', async (_event, payload: { stageId?: unknown; displayIds?: unknown; remember?: unknown }) => {
  const { stageId, displayIds, remember } = payload ?? {}
  if (typeof stageId !== 'string' || !Array.isArray(displayIds)) return { ok: false as const }
  const outputs = await ensureStageOutputs()
  await outputs.setStageDisplays(stageId, displayIds.map(String), remember === true)
  notifyDisplaysChanged()
  return { ok: true as const }
})

function installDisplayListeners(): void {
  const onDisplaysChanged = () => {
    void stageOutputs?.handleDisplaysChanged()
    notifyDisplaysChanged()
  }
  screen.on('display-added', onDisplaysChanged)
  screen.on('display-removed', onDisplaysChanged)
  screen.on('display-metrics-changed', onDisplaysChanged)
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
      registry?: { stages?: Array<{ id: string; electron?: { displayIds?: string[]; lastDisplayIds?: string[] } }> }
    }
    for (const stage of payload.registry?.stages ?? []) {
      if (!stage.electron?.displayIds?.length) continue
      const { displayIds, lastDisplayIds = displayIds } = stage.electron
      await fetch(`${apiBase}/api/stages/${stage.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ electron: { displayIds: [], lastDisplayIds } }),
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

function openDocsWindow(target = '/docs/'): void {
  const path = target.startsWith('/docs') ? target : `/docs/${target.replace(/^\/+/, '')}`
  const url = `${getApiBase()}${path}`
  if (docsWindow && !docsWindow.isDestroyed()) {
    void docsWindow.loadURL(url)
    docsWindow.show()
    docsWindow.focus()
    return
  }
  const appIcon = resolveAppIconPath()
  const win = new BrowserWindow({
    width: 1200,
    height: 860,
    minWidth: 820,
    minHeight: 560,
    title: 'VerseCast — Documentation',
    autoHideMenuBar: true,
    backgroundColor: APP_TITLE_BAR_THEMES.dark.backgroundColor,
    show: false,
    ...(appIcon ? { icon: appIcon } : {}),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  })
  docsWindow = win
  win.once('ready-to-show', () => win.show())
  win.on('closed', () => {
    if (docsWindow === win) docsWindow = null
  })
  void win.loadURL(url)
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
    DOCS_DIST: join(resourcesRoot, 'docs'),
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

  serverWatchdog = createServerWatchdog({
    delaysMs: SERVER_RESTART_DELAYS_MS,
    healthAttempts: SERVER_RESTART_HEALTH_ATTEMPTS,
    healthIntervalMs: SERVER_RESTART_HEALTH_INTERVAL_MS,
    stableMs: SERVER_STABLE_MS,
    spawn: () => spawnServerProcess(true),
    kill: stopServerProcess,
    isRunning: () => serverProcess !== null,
    isHealthy: serverIsHealthy,
    isQuitting: () => isQuitting,
    onRecovered: () => void reportNdiInfoToServer(`http://localhost:${PORT}`),
    onGiveUp: (attempts) =>
      notifyServerFailure(
        'Le serveur local VerseCast s\'est arrêté de façon inattendue.',
        `Le redémarrage automatique a échoué après ${attempts} tentative${attempts > 1 ? 's' : ''}. Consultez le journal : ${getServerLogPath()}`,
      ),
    log: appendServerLog,
  })
  spawnServerProcess()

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

/** `recovered` : relancé après un arrêt imprévu ; l'écran d'accueil ne doit pas couvrir un culte en cours. */
function spawnServerProcess(recovered = false): void {
  const resourcesRoot = getResourcesRoot()
  const serverEntry = join(resourcesRoot, 'server', 'index.js')
  const child = spawn(process.execPath, [serverEntry], {
    env: {
      ...buildServerEnv(),
      ELECTRON_RUN_AS_NODE: '1',
      ...(recovered ? { VERSE_CAST_RECOVERED: '1' } : {}),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })
  serverProcess = child
  pipeServerOutput(child.stdout, 'stdout')
  pipeServerOutput(child.stderr, 'stderr')

  child.on('error', (error) => {
    appendServerLog(`spawn: ${error.message}`)
    if (child.pid !== undefined) return
    if (serverProcess === child) serverProcess = null
    serverWatchdog?.handleExit(null)
  })

  child.on('exit', (code) => {
    if (serverProcess === child) serverProcess = null
    if (isQuitting) return
    console.error(`Serveur VerseCast arrêté (code ${code})`)
    serverWatchdog?.handleExit(code)
  })
}

function stopServerProcess(): void {
  const child = serverProcess
  serverProcess = null
  child?.kill()
}

async function serverIsHealthy(): Promise<boolean> {
  try {
    const response = await fetch(`http://localhost:${PORT}/api/health`)
    return response.ok
  } catch {
    return false
  }
}

function getPreloadPath(): string {
  return join(__dirname, '..', 'preload.cjs')
}

function reloadControlWindow(): void {
  controlWindow?.webContents.reload()
}

let splashReady: Promise<void> | null = null
let resolveSplashReady: (() => void) | null = null

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Police de la régie, déjà livrée avec elle : l'écran de démarrage ne dépend pas d'internet. */
function readSplashFont(): string | null {
  const root = getResourcesRoot()
  const folder = app.isPackaged ? join(root, 'control', 'assets') : join(root, 'node_modules', '@fontsource-variable', 'instrument-sans', 'files')
  try {
    const file = readdirSync(folder).find((name) => /^instrument-sans-latin-wght-normal.*\.woff2$/.test(name))
    return file ? readFileSync(join(folder, file)).toString('base64') : null
  } catch {
    return null
  }
}

function readSplashPhoto(): string | null {
  try {
    return readFileSync(join(__dirname, '..', 'assets', 'splash.jpg')).toString('base64')
  } catch {
    return null
  }
}

function createSplashWindow(): BrowserWindow {
  const splash = new BrowserWindow({
    ...SPLASH_SIZE,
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

  splashReady = new Promise<void>((resolve) => {
    resolveSplashReady = resolve
  })

  const markReady = () => {
    const resolve = resolveSplashReady
    resolveSplashReady = null
    resolve?.()
  }

  splash.once('ready-to-show', () => {
    if (!splash.isDestroyed()) {
      splash.show()
    }
    markReady()
  })

  // Filet de sécurité : le démarrage ne doit jamais attendre indéfiniment le splash.
  splash.webContents.once('did-finish-load', () => {
    setTimeout(markReady, 600)
  })
  setTimeout(markReady, 2500)

  void splash.loadURL(
    `data:text/html;charset=utf-8,${encodeURIComponent(buildSplashHtml({ font: readSplashFont(), photo: readSplashPhoto(), version: app.getVersion() }))}`,
  )

  splash.on('closed', () => {
    if (splashWindow === splash) {
      splashWindow = null
    }
  })

  splashWindow = splash
  return splash
}

async function waitForSplashReady(): Promise<void> {
  if (splashReady) await splashReady
}

async function runSplashJs(script: string): Promise<void> {
  const splash = splashWindow
  if (!splash || splash.isDestroyed()) return
  try {
    await splash.webContents.executeJavaScript(script)
  } catch {
    /* la fenêtre splash a pu être fermée entre-temps */
  }
}

const splashSay = (text: string) => runSplashJs(`window.vcSplash?.say(${JSON.stringify(text)})`)

/** Annonce l'étape, l'exécute, puis montre ce qu'elle a donné : l'écran ne dit rien qui ne soit arrivé. */
async function runSplashStep<T>(label: string, action: () => Promise<T>, describe: (result: T) => string): Promise<T> {
  if (!splashWindow || splashWindow.isDestroyed()) return action()

  await waitForSplashReady()
  await splashSay(label)
  try {
    const result = await action()
    await splashSay(describe(result))
    await sleep(SPLASH_TIMING.resultMs)
    return result
  } catch (error) {
    await splashSay(`Échec : ${label.charAt(0).toLowerCase()}${label.slice(1)}`)
    await sleep(SPLASH_TIMING.failureMs)
    throw error
  }
}

async function closeSplashWindow(): Promise<void> {
  const splash = splashWindow
  if (!splash || splash.isDestroyed()) {
    splashWindow = null
    return
  }

  if (!splash.isDestroyed()) {
    splash.destroy()
  }
  if (splashWindow === splash) {
    splashWindow = null
  }
  splashReady = null
  resolveSplashReady = null
}

/** Premier accès à la base biblique : ouvre le fichier et charge les livres de la première traduction. */
async function warmUpBible(apiBase: string): Promise<Array<{ code: string }> | null> {
  const translations = await readApi<Array<{ code: string }>>(`${apiBase}/api/translations`)
  if (translations?.[0]) await readApi(`${apiBase}/api/books?translation=${encodeURIComponent(translations[0].code)}`)
  return translations
}

/** `null` : le serveur n'a pas répondu, il le fera dès qu'il sera prêt. */
async function readApi<T>(url: string): Promise<T | null> {
  try {
    const response = await fetch(url)
    return response.ok ? ((await response.json()) as T) : null
  } catch {
    return null
  }
}

/** Attend que la régie ait réellement monté son interface avant de la montrer. */
async function waitForControlReady(win: BrowserWindow, timeoutMs = 8000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline && !win.isDestroyed()) {
    try {
      const ready = await win.webContents.executeJavaScript(
        `(() => { const root = document.getElementById('root'); return document.readyState === 'complete' && Boolean(root && root.childElementCount > 0); })();`,
      )
      if (ready) return
    } catch {
      // La page n'est pas encore prête.
    }
    await sleep(80)
  }
}

async function createControlWindow(showWhenReady = true): Promise<void> {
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

  await waitForControlReady(controlWindow)

  if (showWhenReady) {
    controlWindow.show()
    controlWindow.focus()
  }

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
  if (!isPrimaryInstance) return
  try {
    if (process.env.VERSE_CAST_OUTPUT_ONLY !== '1') {
      startHidden = background.startsHidden
      if (!startHidden) createSplashWindow()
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
      openServiceFile: () => {
        void serviceFiles.choose()
      },
      openPreferences: () => openPreferencesModal('general'),
      openBackup: () => openPreferencesModal('backup'),
      openAbout: () => openPreferencesModal('about'),
      openDocs: openDocsWindow,
      checkForUpdates: () => {
        openPreferencesModal('about')
        void checkForAppUpdates()
      },
      requestQuit: () => {
        void requestQuit(controlWindow ?? BrowserWindow.getFocusedWindow())
      },
    })

    await runSplashStep(
      'Démarrage du serveur local',
      async () => {
        await startEmbeddedServer()
        if (!skipServer) return true
        const ready = await waitForHealth()
        if (!ready) {
          console.warn('[verse-cast] API indisponible au démarrage — le NDI sera synchronisé dès que le serveur répondra.')
        }
        return ready
      },
      (ready) => (ready ? `Serveur prêt sur le port ${PORT}` : 'Serveur injoignable'),
    )

    const apiBase = `http://localhost:${PORT}`

    await runSplashStep('Ouverture de la base biblique', () => warmUpBible(apiBase), describeBible)

    await runSplashStep(
      'Ouverture de la bibliothèque de chants',
      () => readApi<{ songbooks: unknown[]; unfiled: number }>(`${apiBase}/api/songbooks`),
      describeSongs,
    )

    await runSplashStep(
      'Détection du module NDI',
      async () => {
        await reportNdiInfoToServer(apiBase)
        await clearPersistedStageProjections(apiBase)
        await applyNdiAutoStart(apiBase)
        return readApi<{ state?: { enabled: boolean } }>(`${apiBase}/api/ndi`)
      },
      (ndi) => describeNdi(getDesktopNdiInfo(), ndi?.state?.enabled ?? false),
    )

    await runSplashStep(
      'Ouverture des sorties',
      async () => {
        await startStageOutputs()
        return readApi<{ registry: { stages: Array<{ enabled: boolean }> } }>(`${apiBase}/api/stages`)
      },
      (outputs) => describeOutputs(outputs?.registry.stages ?? null, listDesktopDisplays().length),
    )

    if (process.env.VERSE_CAST_OUTPUT_ONLY !== '1') {
      await runSplashStep('Chargement de la régie', () => createControlWindow(false), () => 'Régie prête')
    }

    await closeSplashWindow()

    if (process.env.VERSE_CAST_OUTPUT_ONLY !== '1') {
      background.start()
      startupDone = true
      if (!startHidden) background.show()
      serviceFiles.start()
    }

    initDesktopUpdater(() => controlWindow)
    installDisplayListeners()
  } catch (error) {
    console.error('Erreur au démarrage VerseCast Desktop:', error)
    await closeSplashWindow()
    forceQuit()
  }
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    serverWatchdog?.cancel()
    stopServerProcess()
    if (!isQuitting) {
      isQuitting = true
    }
    app.quit()
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) void createWindows()
  else if (startupDone) background.show()
})

// L'installateur est déjà lancé : redemander s'il faut quitter le bloquerait.
nativeUpdater.on('before-quit-for-update', () => {
  isQuitting = true
})

app.on('before-quit', (event) => {
  if (!isQuitting) {
    event.preventDefault()
    void requestQuit(controlWindow ?? BrowserWindow.getFocusedWindow())
    return
  }

  background.stop()
  stageOutputs?.stop()
  stageOutputs = null
  if (pastorMonitor?.getWindow() && !pastorMonitor.getWindow()?.isDestroyed()) {
    pastorMonitor.getWindow()?.destroy()
  }
  pastorMonitor = null
  serverWatchdog?.cancel()
  stopServerProcess()
})
