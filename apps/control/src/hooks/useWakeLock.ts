import { useEffect } from 'react'

const KEEP_AWAKE_SOURCES = [
  { src: '/keep-awake.webm', type: 'video/webm' },
  { src: '/keep-awake.mp4', type: 'video/mp4' },
] as const

/**
 * Maintient l'écran allumé pendant une session active : Wake Lock si le contexte le permet
 * (HTTPS ou localhost), sinon une vidéo muette en boucle, faute de contexte sécurisé sur le réseau local.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active) return

    let disposed = false
    let sentinel: WakeLockSentinel | null = null
    let nativeFailed = false
    let pending = false
    let video: HTMLVideoElement | null = null

    function releaseVideo(): void {
      if (!video) return
      video.pause()
      video.replaceChildren()
      video.load()
      video = null
    }

    function createVideo(): HTMLVideoElement {
      const element = document.createElement('video')
      element.muted = true
      element.playsInline = true
      element.loop = true
      element.preload = 'auto'
      element.setAttribute('muted', '')
      element.setAttribute('playsinline', '')
      element.setAttribute('aria-hidden', 'true')
      for (const source of KEEP_AWAKE_SOURCES) {
        const node = document.createElement('source')
        node.src = source.src
        node.type = source.type
        element.appendChild(node)
      }
      element.addEventListener('loadedmetadata', () => {
        if (element.duration > 1) {
          element.addEventListener('timeupdate', () => {
            if (element.currentTime > 0.5) element.currentTime = 0
          })
        }
      })
      return element
    }

    async function keepAwakeWithVideo(): Promise<void> {
      if (disposed) return
      video ??= createVideo()
      if (!video.paused) return
      try {
        await video.play()
      } catch {
        /* Lecture refusée avant un geste : nouvelle tentative au prochain toucher. */
      }
    }

    async function acquire(): Promise<void> {
      if (disposed || pending || sentinel || document.visibilityState !== 'visible') return
      if (video && !video.paused) return
      pending = true
      try {
        if (!nativeFailed && 'wakeLock' in navigator) {
          try {
            const lock = await navigator.wakeLock.request('screen')
            if (disposed) {
              void lock.release()
              return
            }
            sentinel = lock
            releaseVideo()
            lock.addEventListener('release', () => {
              if (sentinel === lock) sentinel = null
              if (disposed || document.visibilityState !== 'visible') return
              nativeFailed = false
              void acquire()
            })
            return
          } catch {
            nativeFailed = true
          }
        }
        await keepAwakeWithVideo()
      } finally {
        pending = false
      }
    }

    const retry = () => {
      if (!disposed && !sentinel) void acquire()
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void acquire()
    }

    void acquire()
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pointerdown', retry, { passive: true })
    window.addEventListener('keydown', retry)
    window.addEventListener('touchstart', retry, { passive: true })

    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pointerdown', retry)
      window.removeEventListener('keydown', retry)
      window.removeEventListener('touchstart', retry)
      const current = sentinel
      sentinel = null
      releaseVideo()
      void current?.release()
    }
  }, [active])
}
