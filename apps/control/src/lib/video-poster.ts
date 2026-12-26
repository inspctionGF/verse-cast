import { verseCastAssetUrl } from '@verse-cast/shared'

const WIDTH = 384
const LIMIT_MS = 8000
const posters = new Map<string, Promise<HTMLCanvasElement | null>>()
let queue: Promise<unknown> = Promise.resolve()

function capture(url: string): Promise<HTMLCanvasElement | null> {
  return new Promise((resolve) => {
    const video = document.createElement('video')
    const finish = (canvas: HTMLCanvasElement | null) => {
      window.clearTimeout(limit)
      video.removeAttribute('src')
      video.load()
      resolve(canvas)
    }
    const limit = window.setTimeout(() => finish(null), LIMIT_MS)
    video.muted = true
    video.preload = 'auto'
    video.addEventListener('loadedmetadata', () => (video.currentTime = Math.min(0.1, video.duration / 2 || 0)), { once: true })
    video.addEventListener('error', () => finish(null), { once: true })
    video.addEventListener(
      'seeked',
      () => {
        const canvas = document.createElement('canvas')
        canvas.width = WIDTH
        canvas.height = Math.round((WIDTH * video.videoHeight) / video.videoWidth) || 1
        canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height)
        finish(canvas)
      },
      { once: true },
    )
    video.src = verseCastAssetUrl(url)!
  })
}

/** Première image d'une vidéo, capturée une seule fois. Une vidéo à la fois : une grande médiathèque ne bloque pas la régie. */
export function videoPoster(url: string): Promise<HTMLCanvasElement | null> {
  const known = posters.get(url)
  if (known) return known
  const poster = queue.then(() => capture(url))
  queue = poster
  posters.set(url, poster)
  void poster.then((canvas) => {
    if (!canvas) posters.delete(url)
  })
  return poster
}
