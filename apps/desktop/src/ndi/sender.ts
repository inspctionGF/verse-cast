import type { BrowserWindow, NativeImage } from 'electron'
import type { NdiTelemetry } from '@verse-cast/shared'
import { loadGrandiose } from './load-grandiose.js'

const NDI_ENABLED = process.env.NDI_ENABLED !== '0'
const POLL_MS = 2000
const FRAME_MS = 40
const TELEMETRY_MS = 3000
/** Une image fixe est répétée à ce rythme : un récepteur ouvert après coup la reçoit aussitôt. */
const REPEAT_MS = 500
const START_TIMEOUT_MS = 12000
const FRAME_HISTORY = 120
const OFFSCREEN_FRAME_RATE = Math.round(1000 / FRAME_MS)

type NdiSender = Awaited<ReturnType<ReturnType<typeof loadGrandiose>['send']>>
type PaintHandler = (
  event: Electron.Event,
  dirty: Electron.Rectangle,
  image: NativeImage,
) => void

export interface NdiFrameSenderOptions {
  onNdiEnabledChange?: (enabled: boolean) => void
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)
  return sorted[index] ?? 0
}

function formatNdiError(error: unknown): string {
  const raw =
    error instanceof Error
      ? error.message
      : 'Module NDI indisponible. Lancez npm run rebuild:ndi -w @verse-cast/desktop.'
  if (/ndi sdk|ndi runtime|library.*not found|cannot find module/i.test(raw)) {
    return 'Runtime NDI introuvable. Installez NDI Tools depuis ndi.video/tools, puis relancez VerseCast.'
  }
  return raw
}

export class NdiFrameSender {
  private pollTimer: NodeJS.Timeout | null = null
  private frameTimer: NodeJS.Timeout | null = null
  private repeatTimer: NodeJS.Timeout | null = null
  private lastImage: NativeImage | null = null
  private lastSentAt = 0
  private sender: NdiSender | null = null
  private serverEnabled = false
  private frameIndex = 0
  private starting = false
  /** Définitif : une réponse du serveur encore attendue ne doit pas relancer un émetteur arrêté. */
  private stopped = false
  private replaced = false
  private frameDurationsMs: number[] = []
  private windowStartMs = Date.now()
  private captureAttempts = 0
  private sendSuccesses = 0
  private droppedFrames = 0
  private sendFailures = 0
  private lastTelemetryAt = 0
  private paintHandler: PaintHandler | null = null
  private grandiose: ReturnType<typeof loadGrandiose> | null = null
  private paintInFlight = false

  constructor(
    private readonly outputWindow: BrowserWindow,
    private readonly apiBase: string,
    private readonly stageId: string,
    readonly sourceName: string,
    private readonly options: NdiFrameSenderOptions = {},
  ) {}

  start(): void {
    if (!NDI_ENABLED) return
    void this.pollState()
    this.pollTimer = setInterval(() => void this.pollState(), POLL_MS)
  }

  /** `replaced` : un autre émetteur prend la suite et annonce lui-même son état. */
  stop({ replaced = false } = {}): void {
    this.stopped = true
    this.replaced = replaced
    if (this.pollTimer) clearInterval(this.pollTimer)
    this.pollTimer = null
    void this.stopStreaming()
  }

  async restart(): Promise<void> {
    await this.stopStreaming()
    this.resetTelemetry()
    const enabled = await this.resolveServerEnabled()
    this.serverEnabled = enabled
    if (enabled) {
      await this.startStreaming()
    }
  }

  private resetTelemetry(): void {
    this.frameDurationsMs = []
    this.windowStartMs = Date.now()
    this.captureAttempts = 0
    this.sendSuccesses = 0
    this.droppedFrames = 0
    this.sendFailures = 0
    this.lastTelemetryAt = 0
  }

  private usesOffscreenPaint(): boolean {
    if (this.outputWindow.isDestroyed()) return false
    return this.outputWindow.webContents.isOffscreen()
  }

  private notifyEnabledChange(nextEnabled: boolean): void {
    if (nextEnabled === this.serverEnabled) return
    this.serverEnabled = nextEnabled
    this.options.onNdiEnabledChange?.(nextEnabled)
  }

  private async syncStreamingState(serverEnabled: boolean): Promise<void> {
    if (serverEnabled && !this.sender && !this.starting) {
      await this.startStreaming()
      return
    }
    if (!serverEnabled && this.sender) {
      await this.stopStreaming()
    }
  }

  private async resolveServerEnabled(): Promise<boolean> {
    try {
      const response = await fetch(`${this.apiBase}/api/stages/${this.stageId}/ndi`)
      if (response.ok) {
        const state = (await response.json()) as { enabled: boolean }
        return Boolean(state.enabled)
      }

      const fallback = await fetch(`${this.apiBase}/api/ndi`)
      if (!fallback.ok) return this.serverEnabled

      const globalState = (await fallback.json()) as {
        states?: Array<{ stageId?: string; enabled: boolean }>
        state?: { enabled: boolean }
      }
      const stageState =
        globalState.states?.find((item) => item.stageId === this.stageId) ?? globalState.state
      return Boolean(stageState?.enabled)
    } catch {
      return this.serverEnabled
    }
  }

  private async pollState(): Promise<void> {
    const nextEnabled = await this.resolveServerEnabled()
    await this.syncStreamingState(nextEnabled)
    this.notifyEnabledChange(nextEnabled)
  }

  private buildTelemetry(): NdiTelemetry {
    const elapsedSec = Math.max(0.001, (Date.now() - this.windowStartMs) / 1000)
    const avgFrameMs =
      this.frameDurationsMs.length > 0
        ? this.frameDurationsMs.reduce((sum, value) => sum + value, 0) / this.frameDurationsMs.length
        : 0

    return {
      renderFps: Number((this.captureAttempts / elapsedSec).toFixed(1)),
      sendFps: Number((this.sendSuccesses / elapsedSec).toFixed(1)),
      droppedFrames: this.droppedFrames,
      sendFailures: this.sendFailures,
      avgFrameMs: Number(avgFrameMs.toFixed(2)),
      p95FrameMs: Number(percentile(this.frameDurationsMs, 95).toFixed(2)),
      updatedAt: new Date().toISOString(),
    }
  }

  private async reportRuntime(
    running: boolean,
    lastError: string | null,
    forceTelemetry = false,
  ): Promise<void> {
    const now = Date.now()
    const shouldSendTelemetry =
      forceTelemetry || (running && now - this.lastTelemetryAt >= TELEMETRY_MS)

    let telemetry: NdiTelemetry | null = null
    if (shouldSendTelemetry && running) {
      telemetry = this.buildTelemetry()
      this.lastTelemetryAt = now
    }

    try {
      await fetch(`${this.apiBase}/api/ndi/runtime`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ running, lastError, telemetry, stageIds: [this.stageId] }),
      })
    } catch {
      // Ignorer les erreurs réseau locales.
    }
  }

  private attachPaintCapture(grandiose: ReturnType<typeof loadGrandiose>): void {
    if (this.paintHandler) return

    this.outputWindow.webContents.setFrameRate(OFFSCREEN_FRAME_RATE)
    this.paintHandler = (_event, _dirty, image) => {
      this.lastImage = image
      if (!this.sender || !this.serverEnabled || this.paintInFlight) return
      this.paintInFlight = true
      void this.sendNativeImage(grandiose, image).finally(() => {
        this.paintInFlight = false
      })
    }
    this.outputWindow.webContents.on('paint', this.paintHandler)
    this.repeatTimer = setInterval(() => this.repeatFrame(grandiose), REPEAT_MS)
  }

  /** Le rendu hors écran ne peint que les changements : sans cela, une image fixe ne part qu'une fois. */
  private repeatFrame(grandiose: ReturnType<typeof loadGrandiose>): void {
    if (!this.sender || this.paintInFlight || this.outputWindow.isDestroyed()) return
    if (Date.now() - this.lastSentAt < REPEAT_MS - FRAME_MS) return
    if (!this.lastImage) {
      this.outputWindow.webContents.invalidate()
      return
    }
    this.paintInFlight = true
    void this.sendNativeImage(grandiose, this.lastImage).finally(() => {
      this.paintInFlight = false
    })
  }

  private detachPaintCapture(): void {
    if (this.repeatTimer) clearInterval(this.repeatTimer)
    this.repeatTimer = null
    this.lastImage = null
    if (!this.paintHandler || this.outputWindow.isDestroyed()) {
      this.paintHandler = null
      return
    }
    this.outputWindow.webContents.removeListener('paint', this.paintHandler)
    this.paintHandler = null
    this.paintInFlight = false
  }

  private async startStreaming(): Promise<void> {
    if (this.stopped || this.starting || this.sender) return
    this.starting = true
    this.resetTelemetry()

    try {
      const grandiose = loadGrandiose()
      this.grandiose = grandiose
      this.sender = await Promise.race([
        grandiose.send({ name: this.sourceName, clockVideo: true }),
        new Promise<never>((_resolve, reject) => {
          setTimeout(() => {
            reject(
              new Error(
                'Démarrage NDI expiré. Vérifiez NDI Tools (ndi.video/tools), puis relancez VerseCast.',
              ),
            )
          }, START_TIMEOUT_MS)
        }),
      ])
      if (this.stopped) {
        await this.teardownStreaming(null)
        return
      }
      this.frameIndex = 0

      if (this.usesOffscreenPaint()) {
        this.attachPaintCapture(grandiose)
        if (!this.outputWindow.isDestroyed()) {
          this.outputWindow.webContents.invalidate()
        }
      } else {
        this.frameTimer = setInterval(() => {
          void this.captureAndSend(grandiose)
        }, FRAME_MS)
      }

      await this.reportRuntime(true, null, true)
      console.info(`[verse-cast:ndi] Source « ${this.sourceName} » active (stage ${this.stageId}).`)
    } catch (error) {
      const message = formatNdiError(error)
      console.error(`[verse-cast:ndi] Échec stage ${this.stageId} :`, message)
      await this.teardownStreaming(message)
    } finally {
      this.starting = false
    }
  }

  private async stopStreaming(): Promise<void> {
    await this.teardownStreaming(null)
  }

  private async teardownStreaming(lastError: string | null): Promise<void> {
    if (this.frameTimer) clearInterval(this.frameTimer)
    this.frameTimer = null
    this.detachPaintCapture()
    this.grandiose = null

    if (this.sender) {
      try {
        await this.sender.destroy()
      } catch {
        // Ignorer si déjà détruit.
      }
      this.sender = null
    }

    if (!this.replaced) await this.reportRuntime(false, lastError, true)
  }

  private recordFrameDuration(durationMs: number): void {
    this.frameDurationsMs.push(durationMs)
    if (this.frameDurationsMs.length > FRAME_HISTORY) {
      this.frameDurationsMs.shift()
    }
    if (durationMs > FRAME_MS * 1.5) {
      this.droppedFrames += 1
    }
  }

  private async sendNativeImage(
    grandiose: ReturnType<typeof loadGrandiose>,
    image: NativeImage,
  ): Promise<void> {
    if (!this.sender || this.outputWindow.isDestroyed()) return

    const startedAt = performance.now()
    this.captureAttempts += 1

    try {
      const { width, height } = image.getSize()
      if (width <= 0 || height <= 0) {
        this.droppedFrames += 1
        return
      }

      const buffer = image.toBitmap()
      const lineStrideBytes = width * 4

      await this.sender.video({
        xres: width,
        yres: height,
        frameRateN: 30000,
        frameRateD: 1000,
        fourCC: grandiose.FOURCC_BGRA,
        pictureAspectRatio: width / height,
        frameFormatType: grandiose.FORMAT_TYPE_PROGRESSIVE,
        lineStrideBytes,
        data: buffer,
        timecode: this.frameIndex,
      })

      this.frameIndex += 1
      this.sendSuccesses += 1
      this.lastSentAt = Date.now()

      const durationMs = performance.now() - startedAt
      this.recordFrameDuration(durationMs)

      if (Date.now() - this.lastTelemetryAt >= TELEMETRY_MS) {
        await this.reportRuntime(true, null, true)
      }
    } catch (error) {
      this.sendFailures += 1
      this.droppedFrames += 1
      await this.teardownStreaming(formatNdiError(error))
    }
  }

  private async captureAndSend(grandiose: ReturnType<typeof loadGrandiose>): Promise<void> {
    if (!this.sender || this.outputWindow.isDestroyed()) return

    try {
      const image = await this.outputWindow.webContents.capturePage()
      await this.sendNativeImage(grandiose, image)
    } catch (error) {
      this.sendFailures += 1
      this.droppedFrames += 1
      await this.teardownStreaming(formatNdiError(error))
    }
  }
}
