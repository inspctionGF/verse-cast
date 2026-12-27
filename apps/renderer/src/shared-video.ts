import { verseCastPixelUrl } from '@verse-cast/shared'

/** Copie identique dans apps/control et apps/renderer. */

export interface VideoViewer {
  paint: (video: HTMLVideoElement) => void
  /** Appelé si le fichier est illisible. */
  fail: () => void
}

interface Source {
  video: HTMLVideoElement
  viewers: Set<VideoViewer>
  unload: number | undefined
}

/** Une vidéo quittée reste prête un moment : l'aperçu qui passe au programme la reprend aussitôt. */
const KEEP_MS = 30_000
const sources = new Map<string, Source>()

/** Place la lecture sur l'horloge : deux écrans qui montrent la même vidéo sont à la même image. */
export function alignToClock(video: HTMLVideoElement): void {
  if (Number.isFinite(video.duration) && video.duration > 0) video.currentTime = (Date.now() / 1000) % video.duration
}

function open(url: string): Source {
  const video = document.createElement('video')
  const source: Source = { video, viewers: new Set(), unload: undefined }
  video.muted = true
  video.loop = true
  video.playsInline = true
  video.preload = 'auto'
  const paint = () => {
    for (const viewer of source.viewers) viewer.paint(video)
  }
  const onFrame = () => {
    paint()
    video.requestVideoFrameCallback(onFrame)
  }
  video.requestVideoFrameCallback(onFrame)
  video.addEventListener('seeked', paint)
  video.addEventListener('loadedmetadata', () => alignToClock(video), { once: true })
  video.addEventListener('error', () => {
    if (sources.get(url) === source) sources.delete(url)
    for (const viewer of source.viewers) viewer.fail()
  })
  // Le flou lit les pixels de la vidéo.
  if (/^https?:/.test(url)) video.crossOrigin = 'anonymous'
  video.src = verseCastPixelUrl(url)!
  sources.set(url, source)
  return source
}

/** Une seule lecture par vidéo, quel que soit le nombre de moniteurs qui la montrent. */
export function watchVideo(url: string, viewer: VideoViewer): () => void {
  const source = sources.get(url) ?? open(url)
  const { video, viewers } = source
  window.clearTimeout(source.unload)
  viewers.add(viewer)
  video.play().catch(() => undefined)
  viewer.paint(video)
  return () => {
    viewers.delete(viewer)
    if (viewers.size > 0) return
    video.pause()
    source.unload = window.setTimeout(() => {
      if (sources.get(url) === source) sources.delete(url)
      video.removeAttribute('src')
      video.load()
    }, KEEP_MS)
  }
}
