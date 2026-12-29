import { useEffect, useRef } from 'react'
import { isVideoUrl, verseCastAssetUrl } from '@verse-cast/shared'
import { videoPoster } from '../lib/video-poster'

/** Vignette d'une image, ou première image d'une vidéo. */
export function MediaThumb({ url, className }: { url: string; className?: string }) {
  return isVideoUrl(url) ? <VideoPoster url={url} className={className} /> : <img className={className} src={verseCastAssetUrl(url)} alt="" width={16} height={9} loading="lazy" />
}

function VideoPoster({ url, className }: { url: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    let cancelled = false
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return
      observer.disconnect()
      void videoPoster(url).then((poster) => {
        if (cancelled || !poster) return
        canvas.width = poster.width
        canvas.height = poster.height
        canvas.getContext('2d')?.drawImage(poster, 0, 0)
      })
    })
    observer.observe(canvas)
    return () => {
      cancelled = true
      observer.disconnect()
    }
  }, [url])
  return <canvas ref={ref} className={className} width={16} height={9} aria-hidden="true" />
}
