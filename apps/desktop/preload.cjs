const { contextBridge, ipcRenderer } = require('electron')

const INTEGRATED_TITLE_BAR_HEIGHT = 40
const showIntegratedTitleBar = process.platform !== 'darwin'

contextBridge.exposeInMainWorld('verseCastDesktop', {
  isDesktop: true,
  platform: process.platform,
  titleBarHeight: INTEGRATED_TITLE_BAR_HEIGHT,
  showIntegratedTitleBar,
  getMenuSections() {
    return ipcRenderer.invoke('desktop:menu-sections')
  },
  runMenuAction(actionId) {
    return ipcRenderer.invoke('desktop:menu-run', actionId)
  },
  onQuitDialogRequest(callback) {
    const handler = () => callback()
    ipcRenderer.on('desktop:show-quit-dialog', handler)
    return () => ipcRenderer.removeListener('desktop:show-quit-dialog', handler)
  },
  respondQuitDialog(choice) {
    return ipcRenderer.invoke('desktop:quit-dialog-result', choice)
  },
  getBackgroundState() {
    return ipcRenderer.invoke('desktop:background-get')
  },
  setBackgroundState(patch) {
    return ipcRenderer.invoke('desktop:background-set', patch)
  },
  setAppTheme(theme) {
    return ipcRenderer.invoke('desktop:set-app-theme', theme)
  },
  openDocs() {
    return ipcRenderer.invoke('desktop:open-docs')
  },
  pickFolder(options) {
    return ipcRenderer.invoke('desktop:pick-folder', options)
  },
  openFolder(path) {
    return ipcRenderer.invoke('desktop:open-folder', path)
  },
  getNdiInfo() {
    return ipcRenderer.invoke('desktop:ndi-get-info')
  },
  stopNdi() {
    return ipcRenderer.invoke('desktop:ndi-stop')
  },
  restartNdi() {
    return ipcRenderer.invoke('desktop:ndi-restart')
  },
  listDisplays() {
    return ipcRenderer.invoke('desktop:displays-list')
  },
  listInstalledFonts() {
    return ipcRenderer.invoke('desktop:list-installed-fonts')
  },
  projectStage(stageId, displayIds, remember) {
    return ipcRenderer.invoke('desktop:stage-project', { stageId, displayIds, remember })
  },
  identifyDisplays() {
    return ipcRenderer.invoke('desktop:displays-identify')
  },
  onDisplaysChanged(callback) {
    const handler = (_event, payload) => callback(payload)
    ipcRenderer.on('desktop:displays-changed', handler)
    return () => ipcRenderer.removeListener('desktop:displays-changed', handler)
  },
  onOpenPreferences(callback) {
    const handler = (_event, section) => callback(section ?? 'general')
    ipcRenderer.on('desktop:open-preferences', handler)
    return () => ipcRenderer.removeListener('desktop:open-preferences', handler)
  },
  takeServiceFile() {
    return ipcRenderer.invoke('desktop:service-file-take')
  },
  onServiceFile(callback) {
    const handler = () => callback()
    ipcRenderer.on('desktop:service-file', handler)
    return () => ipcRenderer.removeListener('desktop:service-file', handler)
  },
  getUpdateStatus() {
    return ipcRenderer.invoke('desktop:update-get-status')
  },
  checkForUpdates() {
    return ipcRenderer.invoke('desktop:update-check')
  },
  downloadUpdate() {
    return ipcRenderer.invoke('desktop:update-download')
  },
  cancelUpdateDownload() {
    return ipcRenderer.invoke('desktop:update-cancel')
  },
  installUpdate() {
    return ipcRenderer.invoke('desktop:update-install')
  },
  onUpdateStatus(callback) {
    const handler = (_event, payload) => callback(payload)
    ipcRenderer.on('desktop:update-status', handler)
    return () => ipcRenderer.removeListener('desktop:update-status', handler)
  },
})
