import { app, dialog, type BrowserWindow } from 'electron'
import { createReadStream, statSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { Readable } from 'node:stream'
import { SERVICE_FILE_EXTENSION, type ServiceFilePreview } from '@verse-cast/shared'

export interface ServiceFileResult {
  preview?: ServiceFilePreview
  error?: string
}

interface ServiceFilesOptions {
  apiBase: string
  getControlWindow: () => BrowserWindow | null
}

const isServiceFile = (argument: string) => argument.toLowerCase().endsWith(`.${SERVICE_FILE_EXTENSION}`)

/** Fichier reçu en ligne de commande : c'est ainsi que Windows et Linux transmettent un double-clic. */
export function findServiceFile(argv: string[], cwd: string): string | null {
  const argument = argv.slice(1).find((item) => !item.startsWith('--') && isServiceFile(item))
  return argument ? resolve(cwd, argument) : null
}

/**
 * Fichiers de service ouverts depuis le système. Le fichier est confié au serveur, qui le vérifie ;
 * la régie vient chercher le résumé dès qu'elle est prête, même si elle n'était pas encore ouverte.
 */
export class ServiceFiles {
  private path: string | null = null
  private ready = false

  constructor(private readonly options: ServiceFilesOptions) {}

  open(path: string): void {
    this.path = path
    if (this.ready) this.notify()
  }

  /** Avant l'affichage de la régie, sa fenêtre ne doit pas apparaître sous l'écran de démarrage. */
  start(): void {
    this.ready = true
    if (this.path) this.notify()
  }

  private notify(): void {
    const window = this.options.getControlWindow()
    if (!window || window.isDestroyed()) return
    if (window.isMinimized()) window.restore()
    window.show()
    window.focus()
    window.webContents.send('desktop:service-file')
  }

  async take(): Promise<ServiceFileResult | null> {
    const path = this.path
    if (!path || !this.ready) return null
    this.path = null
    try {
      const { size } = statSync(path)
      const response = await fetch(`${this.options.apiBase}/api/services/open`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(size) },
        body: Readable.toWeb(createReadStream(path)) as ReadableStream,
        duplex: 'half',
      } as RequestInit)
      const body = (await response.json()) as ServiceFilePreview & { error?: string }
      return response.ok ? { preview: body } : { error: body.error ?? 'Fichier illisible.' }
    } catch (error) {
      console.error('Ouverture du service impossible :', error)
      return { error: `« ${basename(path)} » n’a pas pu être lu. Vérifiez qu’il est toujours à cet endroit.` }
    }
  }

  async choose(): Promise<void> {
    const options = {
      title: 'Ouvrir un service',
      defaultPath: app.getPath('documents'),
      filters: [{ name: 'Services VerseCast', extensions: [SERVICE_FILE_EXTENSION, 'json'] }],
      properties: ['openFile' as const],
    }
    const window = this.options.getControlWindow()
    const { filePaths } = window ? await dialog.showOpenDialog(window, options) : await dialog.showOpenDialog(options)
    if (filePaths[0]) this.open(filePaths[0])
  }
}
