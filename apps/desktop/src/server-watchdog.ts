export interface ServerWatchdogOptions {
  /** Délais avant chaque tentative de redémarrage. */
  delaysMs: number[]
  healthAttempts: number
  healthIntervalMs: number
  /** Durée sans incident au bout de laquelle le compteur de tentatives repart à zéro. */
  stableMs: number
  spawn: () => void
  kill: () => void
  isRunning: () => boolean
  isHealthy: () => Promise<boolean>
  isQuitting: () => boolean
  onRecovered: () => void
  onGiveUp: (attempts: number) => void | Promise<void>
  log: (line: string) => void
  sleep?: (ms: number) => Promise<void>
}

export interface ServerWatchdog {
  /** À appeler quand le serveur s'arrête sans que l'application soit en train de quitter. */
  handleExit(code: number | null): void
  /** Annule les tentatives en cours (fermeture de l'application). */
  cancel(): void
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export function createServerWatchdog(options: ServerWatchdogOptions): ServerWatchdog {
  const { delaysMs, healthAttempts, healthIntervalMs, stableMs, isQuitting, log } = options
  const sleep = options.sleep ?? defaultSleep
  let attempts = 0
  let recovering = false
  let cancelled = false
  let stableTimer: NodeJS.Timeout | null = null

  const stopped = () => cancelled || isQuitting()

  function clearStableTimer(): void {
    if (stableTimer) clearTimeout(stableTimer)
    stableTimer = null
  }

  function scheduleStableReset(): void {
    clearStableTimer()
    stableTimer = setTimeout(() => {
      stableTimer = null
      attempts = 0
    }, stableMs)
    stableTimer.unref?.()
  }

  async function recover(): Promise<void> {
    recovering = true
    try {
      while (!stopped()) {
        if (attempts >= delaysMs.length) {
          log(`restart: abandon après ${attempts} tentative(s)`)
          await options.onGiveUp(attempts)
          return
        }
        const delay = delaysMs[attempts]
        attempts += 1
        log(`restart: tentative ${attempts}/${delaysMs.length} dans ${delay} ms`)
        await sleep(delay)
        if (stopped()) return
        options.spawn()
        let healthy = false
        for (let index = 0; index < healthAttempts && !stopped() && options.isRunning(); index += 1) {
          healthy = (await options.isHealthy()) && options.isRunning()
          if (healthy || stopped()) break
          await sleep(healthIntervalMs)
        }
        if (stopped()) return
        if (healthy) {
          log('restart: serveur redémarré')
          scheduleStableReset()
          options.onRecovered()
          return
        }
        log('restart: serveur toujours indisponible')
        options.kill()
        await sleep(healthIntervalMs)
      }
    } finally {
      recovering = false
    }
  }

  return {
    handleExit(code) {
      if (stopped()) return
      log(`exit: code ${code ?? 'inconnu'}`)
      if (recovering) return
      clearStableTimer()
      void recover()
    },
    cancel() {
      cancelled = true
      clearStableTimer()
    },
  }
}
