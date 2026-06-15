import {
  app,
  BrowserWindow,
  Menu,
  dialog,
  shell,
  type MenuItemConstructorOptions,
} from 'electron'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

let applicationMenu: Menu | null = null
let actionHandlers: Record<string, () => void> = {}

export interface ApplicationMenuOptions {
  apiPort: number
  getResourcesRoot: () => string
  getControlWindow: () => BrowserWindow | null
  getOutputWindow: () => BrowserWindow | null
  getPastorMonitorWindow: () => BrowserWindow | null
  showOutputWindow: () => Promise<void>
  hideOutputWindow: () => void
  showPastorMonitor: () => void
  hidePastorMonitor: () => void
  reloadPastorMonitor: () => void
  reloadControl: () => void
  reloadOutput: () => void
  openPreferences: () => void
  requestQuit: () => void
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

type MenuItemDef = {
  id: string
  label: string
  accelerator?: string
  enabled?: boolean
  visible?: boolean
}

type MenuSectionDef = {
  label: string
  items: Array<MenuItemDef | 'separator'>
}

function focusedWebContents() {
  return BrowserWindow.getFocusedWindow()?.webContents ?? null
}

function focusedWindow() {
  return BrowserWindow.getFocusedWindow()
}

function formatAccelerator(accelerator?: string): string | undefined {
  if (!accelerator) return undefined
  if (process.platform === 'darwin') {
    return accelerator
      .replace(/CmdOrCtrl\+/g, '⌘')
      .replace(/CommandOrControl\+/g, '⌘')
      .replace(/Alt\+/g, '⌥')
      .replace(/Shift\+/g, '⇧')
      .replace(/\+/g, '')
  }
  return accelerator
    .replace(/CmdOrCtrl\+/g, 'Ctrl+')
    .replace(/CommandOrControl\+/g, 'Ctrl+')
}

function openObsGuide(resourcesRoot: string): void {
  const candidates = [
    join(resourcesRoot, 'docs', 'OBS.fr.md'),
    join(resourcesRoot, '..', 'docs', 'OBS.fr.md'),
  ]
  const docPath = candidates.find((path) => existsSync(path))
  if (docPath) {
    void shell.openPath(docPath)
    return
  }
  void dialog.showMessageBox({
    type: 'info',
    title: 'Guide OBS',
    message: 'Guide OBS indisponible dans cette installation.',
    detail:
      'Consultez la documentation du dépôt VerseCast (docs/OBS.fr.md) pour configurer la source Navigateur transparente ou NDI.',
    buttons: ['OK'],
  })
}

async function showAbout(apiPort: number): Promise<void> {
  await dialog.showMessageBox({
    type: 'info',
    title: 'À propos de VerseCast NDI',
    message: 'VerseCast NDI',
    detail: [
      `Version ${app.getVersion()}`,
      '',
      'Projection de versets bibliques 1080p pour régie, OBS et NDI.',
      '',
      `Serveur local : http://localhost:${apiPort}`,
      '',
      '© 2026 IGF Digital',
      'Licence : MIT ou Apache 2.0 (au choix).',
    ].join('\n'),
    buttons: ['OK'],
  })
}

function buildActionHandlers(options: ApplicationMenuOptions): Record<string, () => void> {
  return {
    'file.preferences': () => options.openPreferences(),
    'file.quit': () => options.requestQuit(),
    'file.close-window': () => focusedWindow()?.close(),
    'edit.undo': () => focusedWebContents()?.undo(),
    'edit.redo': () => focusedWebContents()?.redo(),
    'edit.cut': () => focusedWebContents()?.cut(),
    'edit.copy': () => focusedWebContents()?.copy(),
    'edit.paste': () => focusedWebContents()?.paste(),
    'edit.select-all': () => focusedWebContents()?.selectAll(),
    'view.show-output': () => {
      void options.showOutputWindow()
    },
    'view.hide-output': () => options.hideOutputWindow(),
    'view.show-pastor-monitor': () => options.showPastorMonitor(),
    'view.hide-pastor-monitor': () => options.hidePastorMonitor(),
    'view.reload-pastor-monitor': () => options.reloadPastorMonitor(),
    'view.reload-control': () => options.reloadControl(),
    'view.reload-output': () => options.reloadOutput(),
    'view.toggle-fullscreen': () => {
      const window = focusedWindow()
      if (!window) return
      window.setFullScreen(!window.isFullScreen())
    },
    'view.devtools': () => focusedWebContents()?.toggleDevTools(),
    'window.focus-control': () => {
      const window = options.getControlWindow()
      if (!window || window.isDestroyed()) return
      window.show()
      window.focus()
    },
    'window.focus-output': () => {
      void options.showOutputWindow()
    },
    'window.focus-pastor-monitor': () => {
      options.showPastorMonitor()
      const window = options.getPastorMonitorWindow()
      if (!window || window.isDestroyed()) return
      window.show()
      window.focus()
    },
    'window.minimize': () => focusedWindow()?.minimize(),
    'window.close': () => focusedWindow()?.close(),
    'help.obs-guide': () => openObsGuide(options.getResourcesRoot()),
    'help.user-data': () => {
      void shell.openPath(app.getPath('userData'))
    },
    'help.about': () => {
      void showAbout(options.apiPort)
    },
  }
}

function buildMenuSections(options: ApplicationMenuOptions): MenuSectionDef[] {
  const isMac = process.platform === 'darwin'

  const fileItems: MenuSectionDef['items'] = isMac
    ? [
        { id: 'file.preferences', label: 'Préférences…', accelerator: 'CmdOrCtrl+,' },
        'separator',
        { id: 'file.close-window', label: 'Fermer la fenêtre' },
      ]
    : [
        { id: 'file.preferences', label: 'Préférences…', accelerator: 'CmdOrCtrl+,' },
        'separator',
        { id: 'file.quit', label: 'Quitter', accelerator: 'Alt+F4' },
      ]

  const editItems: MenuSectionDef['items'] = [
    { id: 'edit.undo', label: 'Annuler', accelerator: 'CmdOrCtrl+Z' },
    { id: 'edit.redo', label: 'Rétablir', accelerator: process.platform === 'darwin' ? 'Shift+CmdOrCtrl+Z' : 'CmdOrCtrl+Y' },
    'separator',
    { id: 'edit.cut', label: 'Couper', accelerator: 'CmdOrCtrl+X' },
    { id: 'edit.copy', label: 'Copier', accelerator: 'CmdOrCtrl+C' },
    { id: 'edit.paste', label: 'Coller', accelerator: 'CmdOrCtrl+V' },
    'separator',
    { id: 'edit.select-all', label: 'Tout sélectionner', accelerator: 'CmdOrCtrl+A' },
  ]

  const viewItems: MenuSectionDef['items'] = [
    { id: 'view.show-output', label: 'Démarrer les sorties NDI (arrière-plan)', accelerator: 'CmdOrCtrl+Shift+O' },
    { id: 'view.hide-output', label: 'Arrêter les sorties NDI' },
    'separator',
    {
      id: 'view.show-pastor-monitor',
      label: 'Afficher le moniteur pasteur',
      accelerator: 'CmdOrCtrl+Shift+M',
    },
    { id: 'view.hide-pastor-monitor', label: 'Masquer le moniteur pasteur' },
    { id: 'view.reload-pastor-monitor', label: 'Recharger le moniteur pasteur' },
    'separator',
    { id: 'view.reload-control', label: 'Recharger le panneau opérateur', accelerator: 'CmdOrCtrl+R' },
    { id: 'view.reload-output', label: 'Recharger la sortie OBS', accelerator: 'CmdOrCtrl+Shift+R' },
    'separator',
    { id: 'view.toggle-fullscreen', label: 'Plein écran (fenêtre active)', accelerator: 'F11' },
  ]

  if (!app.isPackaged) {
    viewItems.push('separator', {
      id: 'view.devtools',
      label: 'Outils de développement',
      accelerator: 'F12',
    })
  }

  const windowItems: MenuSectionDef['items'] = [
    { id: 'window.focus-control', label: 'Panneau opérateur', accelerator: 'CmdOrCtrl+1' },
    { id: 'window.focus-output', label: 'Sortie OBS', accelerator: 'CmdOrCtrl+2' },
    {
      id: 'window.focus-pastor-monitor',
      label: 'Moniteur pasteur',
      accelerator: 'CmdOrCtrl+3',
    },
    'separator',
    { id: 'window.minimize', label: 'Réduire' },
    { id: 'window.close', label: 'Fermer' },
  ]

  const helpItems: MenuSectionDef['items'] = [
    { id: 'help.obs-guide', label: 'Guide OBS' },
    { id: 'help.user-data', label: 'Ouvrir le dossier de données' },
    'separator',
    { id: 'help.about', label: 'À propos de VerseCast NDI' },
  ]

  const sections: MenuSectionDef[] = [
    { label: 'Fichier', items: fileItems },
    { label: 'Édition', items: editItems },
    { label: 'Affichage', items: viewItems },
    { label: 'Fenêtre', items: windowItems },
    { label: 'Aide', items: helpItems },
  ]

  return sections.filter((section) => section.items.length > 0)
}

function toNativeSubmenu(items: MenuSectionDef['items']): MenuItemConstructorOptions[] {
  const template: MenuItemConstructorOptions[] = []

  for (const entry of items) {
    if (entry === 'separator') {
      template.push({ type: 'separator' })
      continue
    }
    if (entry.visible === false) continue

    template.push({
      label: entry.label,
      accelerator: entry.accelerator,
      enabled: entry.enabled ?? true,
      click: () => {
        actionHandlers[entry.id]?.()
      },
    })
  }

  return template
}

function toDesktopMenuSections(sections: MenuSectionDef[]): DesktopMenuSectionDto[] {
  return sections.map((section) => ({
    label: section.label,
    items: section.items.flatMap((entry): DesktopMenuEntryDto[] => {
      if (entry === 'separator') return [{ type: 'separator' }]
      if (entry.visible === false) return []
      return [
        {
          type: 'item',
          id: entry.id,
          label: entry.label,
          accelerator: formatAccelerator(entry.accelerator),
          enabled: entry.enabled ?? true,
        },
      ]
    }),
  }))
}

let cachedSections: MenuSectionDef[] = []

export function getDesktopMenuSections(): DesktopMenuSectionDto[] {
  return toDesktopMenuSections(cachedSections)
}

export function runDesktopMenuAction(actionId: string): void {
  actionHandlers[actionId]?.()
}

export function installApplicationMenu(options: ApplicationMenuOptions): void {
  actionHandlers = buildActionHandlers(options)
  cachedSections = buildMenuSections(options)

  const isMac = process.platform === 'darwin'
  const template: MenuItemConstructorOptions[] = []

  if (isMac) {
    template.push({
      label: app.name,
      submenu: [
        {
          label: 'À propos de VerseCast NDI',
          click: () => {
            void showAbout(options.apiPort)
          },
        },
        { type: 'separator' },
        { label: 'Services', role: 'services' },
        { type: 'separator' },
        { label: 'Masquer VerseCast NDI', role: 'hide' },
        { label: 'Masquer les autres', role: 'hideOthers' },
        { label: 'Tout afficher', role: 'unhide' },
        { type: 'separator' },
        { label: 'Quitter VerseCast NDI', click: () => options.requestQuit() },
      ],
    })
  }

  for (const section of cachedSections) {
    template.push({
      label: section.label,
      submenu: toNativeSubmenu(section.items),
    })
  }

  applicationMenu = Menu.buildFromTemplate(template)
  Menu.setApplicationMenu(applicationMenu)
}
