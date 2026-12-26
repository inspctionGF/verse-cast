import type { ServiceFilePreview } from '@verse-cast/shared'

export type PreferencesSection =
  | 'general'
  | 'appearance'
  | 'broadcast'
  | 'ndi'
  | 'obs'
  | 'advanced'
  | 'about'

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

export interface DesktopNdiInfo {
  installed: boolean
  moduleVersion: string | null
  grandiosePath: string | null
  appVersion: string | null
  userDataPath: string
  isDesktop: boolean
}

export interface DesktopDisplayInfo {
  id: string
  label: string
  description: string
  width: number
  height: number
  isPrimary: boolean
}

export interface DesktopDisplaysPayload {
  displays: DesktopDisplayInfo[]
  hasExternal: boolean
}

export interface VerseCastDesktopBridge {
  isDesktop: boolean
  platform: string
  titleBarHeight: number
  showIntegratedTitleBar: boolean
  getMenuSections: () => Promise<DesktopMenuSectionDto[]>
  runMenuAction: (actionId: string) => Promise<void>
  onQuitDialogRequest: (callback: () => void) => () => void
  respondQuitDialog: (confirmed: boolean) => Promise<void>
  setAppTheme: (theme: 'light' | 'dark') => Promise<void>
  openDocs: () => Promise<void>
  getNdiInfo: () => Promise<DesktopNdiInfo>
  stopNdi: () => Promise<void>
  restartNdi: () => Promise<void>
  listDisplays: () => Promise<DesktopDisplaysPayload>
  listInstalledFonts: () => Promise<string[]>
  projectStage: (stageId: string, displayId: string) => Promise<{ ok: boolean }>
  stopStageProjection: (stageId: string) => Promise<{ ok: boolean }>
  onDisplaysChanged: (callback: (payload: DesktopDisplaysPayload) => void) => () => void
  onOpenPreferences: (callback: (section: PreferencesSection) => void) => () => void
  /** Fichier de service ouvert depuis le système ; `null` s'il n'y en a pas. */
  takeServiceFile: () => Promise<{ preview?: ServiceFilePreview; error?: string } | null>
  onServiceFile: (callback: () => void) => () => void
  getUpdateStatus: () => Promise<DesktopUpdateStatus>
  checkForUpdates: () => Promise<DesktopUpdateStatus>
  downloadUpdate: () => Promise<void>
  cancelUpdateDownload: () => Promise<void>
  installUpdate: () => Promise<{ ok: boolean }>
  onUpdateStatus: (callback: (status: DesktopUpdateStatus) => void) => () => void
}

export interface DesktopMenuItemDto {
  type: 'item'
  id: string
  label: string
  accelerator?: string
  enabled: boolean
}

export interface DesktopMenuSeparatorDto {
  type: 'separator'
}

export type DesktopMenuEntryDto = DesktopMenuItemDto | DesktopMenuSeparatorDto

export interface DesktopMenuSectionDto {
  label: string
  items: DesktopMenuEntryDto[]
}

declare global {
  interface Window {
    verseCastDesktop?: VerseCastDesktopBridge
  }
}

export {}
