import { useEffect } from 'react'

const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/** Safari ne garde l'écran allumé que pour une vidéo avec piste son, ni muette ni en boucle (la piste est silencieuse). */
function createSilentVideo(): HTMLVideoElement {
  const video = document.createElement('video')
  video.playsInline = true
  video.src = '/keep-awake.mp4'
  video.addEventListener('timeupdate', () => {
    if (video.currentTime > 0.5) video.currentTime = 0
  })
  return video
}

/** Chrome ignore une vidéo muette hors de la page, sauf si elle lit un flux : ici, un canevas de 2 pixels. */
function createStreamVideo(): HTMLVideoElement {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2
  canvas.getContext('2d')?.fillRect(0, 0, 2, 2)
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.srcObject = canvas.captureStream()
  return video
}

/**
 * Maintient l'écran allumé pendant une session active. Wake Lock n'existe qu'en HTTPS ou sur localhost :
 * sur le réseau local en HTTP, une vidéo invisible prend le relais.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active) return

    let disposed = false
    let pending = false
    let sentinel: WakeLockSentinel | null = null
    let video: HTMLVideoElement | null = null

    async function acquire(): Promise<void> {
      if (disposed || pending || document.visibilityState !== 'visible') return
      if ((sentinel && !sentinel.released) || (video && !video.paused)) return
      pending = true
      try {
        if ('wakeLock' in navigator) {
          sentinel = await navigator.wakeLock.request('screen')
          if (disposed) void sentinel.release()
          return
        }
        video ??= isIOS() ? createSilentVideo() : createStreamVideo()
        await video.play()
        if (disposed) video.pause()
      } catch {
        /* Refusé avant un geste ou en économie d'énergie : nouvelle tentative au prochain toucher. */
      } finally {
        pending = false
      }
    }

    const retry = () => void acquire()
    void acquire()
    document.addEventListener('visibilitychange', retry)
    window.addEventListener('click', retry, true)

    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', retry)
      window.removeEventListener('click', retry, true)
      void sentinel?.release()
      video?.pause()
      if (video?.srcObject instanceof MediaStream) video.srcObject.getTracks().forEach((track) => track.stop())
    }
  }, [active])
}
