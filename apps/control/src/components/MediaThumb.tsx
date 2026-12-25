import { isVideoUrl, verseCastAssetUrl } from '@verse-cast/shared'

/** Vignette d'une image, ou première image d'une vidéo. */
export function MediaThumb({ url, className }: { url: string; className?: string }) {
  const src = verseCastAssetUrl(url)
  return isVideoUrl(url) ? (
    <video className={className} src={`${src}#t=0.1`} muted playsInline preload="metadata" aria-hidden="true" />
  ) : (
    <img className={className} src={src} alt="" loading="lazy" />
  )
}
