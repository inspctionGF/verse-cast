import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { autoUpdater } = require('electron-updater') as typeof import('electron-updater')

export type DesktopUpdatePhase =
  | 'unsupported'
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error'

export interface DesktopUpdateStatus {
  phase: DesktopUpdatePhase
  currentVersion: string
  availableVersion: string | null
  percent: number | null
  bytesPerSecond: number | null
  transferred: number | null
  total: number | null
  errorMessage: string | null
  releaseNotes: string | null
  releaseDate: string | null
}

type GetControlWindow = () => BrowserWindow | null

let getControlWindow: GetControlWindow = () => null
let status: DesktopUpdateStatus = createInitialStatus()
let checkInFlight: Promise<DesktopUpdateStatus> | null = null

function createInitialStatus(): DesktopUpdateStatus {
  return {
    phase: app.isPackaged ? 'idle' : 'unsupported',
    currentVersion: app.getVersion(),
    availableVersion: null,
    percent: null,
    bytesPerSecond: null,
    transferred: null,
    total: null,
    errorMessage: null,
    releaseNotes: null,
    releaseDate: null,
  }
}

function isUpdaterEnabled(): boolean {
  return app.isPackaged
}

function patchStatus(partial: Partial<DesktopUpdateStatus>): DesktopUpdateStatus {
  status = { ...status, ...partial }
  notifyRenderer()
  return status
}

function notifyRenderer(): void {
  const window = getControlWindow()
  if (!window || window.isDestroyed()) return
  window.webContents.send('desktop:update-status', status)
}

function formatReleaseNotes(notes: unknown): string | null {
  if (typeof notes === 'string' && notes.trim()) return notes.trim()
  if (Array.isArray(notes)) {
    const joined = notes
      .map((entry) => {
        if (typeof entry === 'string') return entry
        if (entry && typeof entry === 'object' && 'note' in entry) {
          return String((entry as { note?: unknown }).note ?? '')
        }
        return ''
      })
      .filter(Boolean)
      .join('\n\n')
    return joined.trim() || null
  }
  return null
}

function showUpdateDownloadedDialog(): void {
  const parent = getControlWindow()
  const version = status.availableVersion ?? 'nouvelle'
  const options = {
    type: 'info' as const,
    title: 'Mise à jour prête',
    message: `VerseCast NDI ${version} a été téléchargée.`,
    detail:
      'Redémarrez l\'application pour terminer l\'installation. Vos réglages et données seront conservés.',
    buttons: ['Plus tard', 'Redémarrer maintenant'],
    defaultId: 1,
    cancelId: 0,
    noLink: true,
  }

  const promise =
    parent && !parent.isDestroyed()
      ? dialog.showMessageBox(parent, options)
      : dialog.showMessageBox(options)

  void promise.then(({ response }) => {
    if (response === 1) {
      autoUpdater.quitAndInstall(false, true)
    }
  })
}

function formatUpdaterError(raw: string): string {
  const text = raw.trim()
  if (!text) return 'Impossible de vérifier les mises à jour pour le moment.'

  if (text.includes('404') && (text.includes('releases') || text.includes('releases.atom'))) {
    return (
      'Aucune release GitHub accessible (404). Publiez une version sur GitHub Releases avec l\'installateur Windows et le fichier latest.yml. Tant qu\'aucune release n\'existe, la vérification échouera.'
    )
  }

  if (text.includes('403') || text.toLowerCase().includes('authentication token')) {
    return (
      'Accès refusé au dépôt GitHub (403). Vérifiez les droits du token de publication (scope repo ou Contents en écriture).'
    )
  }

  const firstLine = text.split('\n').find((line) => line.trim())?.trim() ?? text
  if (firstLine.length > 240) {
    return `${firstLine.slice(0, 237)}…`
  }
  return firstLine
}

function wireAutoUpdaterEvents(): void {
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.allowDowngrade = false

  autoUpdater.on('checking-for-update', () => {
    patchStatus({
      phase: 'checking',
      errorMessage: null,
      availableVersion: null,
      percent: null,
      bytesPerSecond: null,
      transferred: null,
      total: null,
      releaseNotes: null,
      releaseDate: null,
    })
  })

  autoUpdater.on('update-available', (info) => {
    patchStatus({
      phase: 'available',
      availableVersion: info.version ?? null,
      releaseNotes: formatReleaseNotes(info.releaseNotes),
      releaseDate: info.releaseDate ?? null,
      errorMessage: null,
    })
  })

  autoUpdater.on('update-not-available', () => {
    patchStatus({
      phase: 'not-available',
      availableVersion: null,
      errorMessage: null,
    })
  })

  autoUpdater.on('download-progress', (progress) => {
    patchStatus({
      phase: 'downloading',
      percent: progress.percent ?? null,
      bytesPerSecond: progress.bytesPerSecond ?? null,
      transferred: progress.transferred ?? null,
      total: progress.total ?? null,
    })
  })

  autoUpdater.on('update-downloaded', (info) => {
    patchStatus({
      phase: 'downloaded',
      availableVersion: info.version ?? status.availableVersion,
      percent: 100,
      errorMessage: null,
    })
    showUpdateDownloadedDialog()
  })

  autoUpdater.on('error', (error) => {
    patchStatus({
      phase: 'error',
      errorMessage: formatUpdaterError(error.message || 'Impossible de vérifier les mises à jour.'),
    })
  })
}

async function runUpdateCheck(): Promise<DesktopUpdateStatus> {
  if (!isUpdaterEnabled()) {
    return patchStatus({
      phase: 'unsupported',
      errorMessage: 'Les mises à jour automatiques ne sont disponibles que dans l\'installateur.',
    })
  }

  if (checkInFlight) return checkInFlight

  checkInFlight = autoUpdater
    .checkForUpdates()
    .then(() => status)
    .catch((error: unknown) => {
      const message =
        error instanceof Error ? error.message : 'Impossible de vérifier les mises à jour.'
      return patchStatus({ phase: 'error', errorMessage: formatUpdaterError(message) })
    })
    .finally(() => {
      checkInFlight = null
    })

  return checkInFlight
}

export function getDesktopUpdateStatus(): DesktopUpdateStatus {
  return status
}

export function checkForAppUpdates(): Promise<DesktopUpdateStatus> {
  return runUpdateCheck()
}

export function installDownloadedUpdate(): void {
  if (status.phase !== 'downloaded') return
  autoUpdater.quitAndInstall(false, true)
}

export function registerDesktopUpdaterIpc(getWindow: GetControlWindow): void {
  getControlWindow = getWindow

  ipcMain.handle('desktop:update-get-status', () => getDesktopUpdateStatus())
  ipcMain.handle('desktop:update-check', () => checkForAppUpdates())
  ipcMain.handle('desktop:update-install', () => {
    installDownloadedUpdate()
    return { ok: true as const }
  })
}

export function initDesktopUpdater(getWindow: GetControlWindow): void {
  getControlWindow = getWindow
  status = createInitialStatus()

  if (!isUpdaterEnabled()) return

  wireAutoUpdaterEvents()

  const startupDelayMs = 12_000
  setTimeout(() => {
    void runUpdateCheck()
  }, startupDelayMs)
}
