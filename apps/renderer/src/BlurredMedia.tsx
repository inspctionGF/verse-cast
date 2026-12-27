import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { isVideoUrl, verseCastPixelUrl, type ImageBlur } from '@verse-cast/shared'
import { paintBlur } from './media-blur'
import { watchVideo } from './shared-video'

/** Copie identique dans apps/control et apps/renderer. */

const PREVIEW_DENSITY = 2 / 3
const PREVIEW_VIDEO_MS = 80

type Fit = 'cover' | 'contain' | 'fill' | 'none'

/** Cadre l'image comme `object-fit`, au centre. */
function frameImage(target: HTMLCanvasElement, image: CanvasImageSource, imageWidth: number, imageHeight: number, fit: Fit, density: number): void {
  const context = target.getContext('2d')!
  const { width, height } = target
  const ratios = [width / imageWidth, height / imageHeight]
  const scale = fit === 'cover' ? Math.max(...ratios) : fit === 'contain' ? Math.min(...ratios) : density
  const drawnWidth = fit === 'fill' ? width : imageWidth * scale
  const drawnHeight = fit === 'fill' ? height : imageHeight * scale
  context.clearRect(0, 0, width, height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, (width - drawnWidth) / 2, (height - drawnHeight) / 2, drawnWidth, drawnHeight)
}

interface BlurredMediaProps {
  url: string
  fit: Fit
  blur: ImageBlur
  /** Une sortie est dessinée à sa taille réelle, un aperçu en plus petit. */
  output: boolean
  opacity?: number
  onReady?: () => void
  /** Montré tant que le flou n'est pas dessiné, et si l'ordinateur ne sait pas le faire. */
  children?: ReactNode
}

/** Image ou vidéo floutée par la carte graphique ; l'original n'est jamais modifié. */
export function BlurredMedia({ url, fit, blur, output, opacity, onReady, children }: BlurredMediaProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [painted, setPainted] = useState(false)
  const latest = useRef({ fit, blur, output, onReady })
  latest.current = { fit, blur, output, onReady }

  const [tools] = useState(() => {
    const framed = document.createElement('canvas')
    let image: HTMLImageElement | null = null

    const settle = (done: boolean) => {
      setPainted(done)
      latest.current.onReady?.()
    }
    /** `reframe` : l'image ou son cadrage a changé, et pas seulement le flou. */
    const paint = (source: CanvasImageSource, width: number, height: number, reframe: boolean) => {
      const canvas = ref.current
      if (!canvas || width === 0 || canvas.offsetWidth === 0) return
      const shown = canvas.getBoundingClientRect().width / canvas.offsetWidth
      const density = latest.current.output ? Math.min(2, Math.max(1, shown * window.devicePixelRatio)) : PREVIEW_DENSITY
      const size = { width: Math.max(1, Math.round(canvas.offsetWidth * density)), height: Math.max(1, Math.round(canvas.offsetHeight * density)) }
      const resized = framed.width !== size.width || framed.height !== size.height
      if (resized) Object.assign(framed, size)
      if (reframe || resized) frameImage(framed, source, width, height, latest.current.fit, density)
      const result = paintBlur({ source: framed, width: canvas.offsetWidth, height: canvas.offsetHeight, blur: latest.current.blur })
      if (result) {
        if (canvas.width !== size.width || canvas.height !== size.height) Object.assign(canvas, size)
        const context = canvas.getContext('2d')!
        context.globalCompositeOperation = 'copy'
        context.drawImage(result, 0, 0)
      }
      settle(result !== null)
    }
    return {
      settle,
      paint,
      setImage: (next: HTMLImageElement | null) => {
        image = next
      },
      repaint: (reframe: boolean) => {
        if (image) paint(image, image.naturalWidth, image.naturalHeight, reframe)
      },
    }
  })

  useEffect(() => {
    if (isVideoUrl(url)) {
      let paintedAt = -Infinity
      return watchVideo(url, {
        fail: () => tools.settle(false),
        paint: (video) => {
          if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.seeking) return
          const now = performance.now()
          if (!latest.current.output && now - paintedAt < PREVIEW_VIDEO_MS) return
          paintedAt = now
          tools.paint(video, video.videoWidth, video.videoHeight, true)
        },
      })
    }
    let cancelled = false
    const loaded = new Image()
    // Sans l'accord du site d'origine, les pixels d'une image distante sont interdits : elle reste nette.
    loaded.crossOrigin = 'anonymous'
    loaded.src = verseCastPixelUrl(url)!
    loaded.decode().then(
      () => {
        if (cancelled) return
        tools.setImage(loaded)
        tools.repaint(true)
      },
      () => {
        if (!cancelled) tools.settle(false)
      },
    )
    return () => {
      cancelled = true
      tools.setImage(null)
    }
  }, [url, tools])

  useLayoutEffect(() => tools.repaint(true), [fit, output, tools])
  const settings = JSON.stringify(blur)
  useLayoutEffect(() => tools.repaint(false), [settings, tools])
  useEffect(() => {
    const redraw = () => tools.repaint(false)
    const observer = new ResizeObserver(redraw)
    observer.observe(ref.current!)
    window.addEventListener('resize', redraw)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', redraw)
    }
  }, [tools])

  return (
    <>
      {painted || !children ? null : (
        // Sans carte graphique, le flou gaussien reste possible en CSS ; les autres montrent l'image nette.
        <div style={{ position: 'absolute', inset: 0, filter: blur.type === 'gaussian' ? `blur(${blur.amount}px)` : undefined }}>{children}</div>
      )}
      <canvas ref={ref} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity, visibility: painted ? undefined : 'hidden' }} />
    </>
  )
}
