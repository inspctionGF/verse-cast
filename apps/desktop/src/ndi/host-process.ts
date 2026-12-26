import { app } from 'electron'
import { spawn, type ChildProcess } from 'node:child_process'

export interface NdiHostConfig {
  stageId: string
  sourceName: string
  url: string
  apiBase: string
  width: number
  height: number
  transparent: boolean
  userDataPath: string
}

const STOP_TIMEOUT_MS = 3000
const RETRY_MIN_MS = 1000
const RETRY_MAX_MS = 30_000
/** Au-delà, un nouvel arrêt n'a plus de lien avec le précédent : on relance de nouveau sans attendre. */
const STABLE_MS = 60_000

/** Lance le processus d'une sortie NDI et le relance s'il tombe, sans toucher à la régie ni aux autres sorties. */
export class NdiHostProcess {
  private child: ChildProcess | null = null
  private retryTimer: NodeJS.Timeout | null = null
  private retryMs = RETRY_MIN_MS
  private stopped = false

  constructor(private readonly config: NdiHostConfig) {}

  start(): void {
    const startedAt = Date.now()
    const env: NodeJS.ProcessEnv = { ...process.env, VERSE_CAST_NDI_HOST: JSON.stringify(this.config) }
    delete env.ELECTRON_RUN_AS_NODE
    const child = spawn(process.execPath, app.isPackaged ? [] : [app.getAppPath()], {
      env,
      stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
      windowsHide: true,
    })
    this.child = child
    let ended = false
    const onEnd = (reason: string) => {
      if (ended) return
      ended = true
      this.child = null
      if (this.stopped) return
      if (Date.now() - startedAt > STABLE_MS) this.retryMs = RETRY_MIN_MS
      console.error(`[verse-cast:ndi] Sortie ${this.config.stageId} arrêtée (${reason}), relance dans ${this.retryMs / 1000} s.`)
      void this.reportFailure()
      this.retryTimer = setTimeout(() => this.start(), this.retryMs)
      this.retryMs = Math.min(this.retryMs * 2, RETRY_MAX_MS)
    }
    child.once('exit', (code, signal) => onEnd(signal ?? `code ${code}`))
    child.once('error', (error) => onEnd(error.message))
  }

  /** Terminé quand le nom de la source est de nouveau libre sur le réseau. */
  stop(): Promise<void> {
    this.stopped = true
    if (this.retryTimer) clearTimeout(this.retryTimer)
    const child = this.child
    if (!child) return Promise.resolve()
    return new Promise((resolve) => {
      const timer = setTimeout(() => child.kill('SIGKILL'), STOP_TIMEOUT_MS)
      child.once('exit', () => {
        clearTimeout(timer)
        resolve()
      })
      if (child.connected) child.send('stop', () => undefined)
      else child.kill('SIGKILL')
    })
  }

  /** À la fermeture de VerseCast : rien ne doit rester ouvert, sinon l'installateur ne peut pas remplacer l'application. */
  kill(): void {
    this.stopped = true
    if (this.retryTimer) clearTimeout(this.retryTimer)
    this.child?.kill('SIGKILL')
  }

  private async reportFailure(): Promise<void> {
    await fetch(`${this.config.apiBase}/api/ndi/runtime`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ running: false, lastError: 'L’envoi NDI s’est arrêté. Relance automatique en cours.', telemetry: null, stageIds: [this.config.stageId] }),
    }).catch(() => undefined)
  }
}
