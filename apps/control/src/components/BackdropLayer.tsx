import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { hasImageBlur, imageAdjustCss, isVideoUrl, verseCastAssetUrl, type Backdrop } from '@verse-cast/shared'
import { BlurredMedia } from './BlurredMedia'
import { LoopVideo, PreviewVideoContext } from './CanvasLayer'

/** Copie identique dans apps/control et apps/renderer. */

interface Entry {
  id: number
  backdrop: Backdrop
  /** Première image disponible : le fondu peut commencer. */
  ready: boolean
  durationMs: number
}

/** Au-delà, le nouveau fond apparaît même si son fichier n'a pas fini de charger. */
const LOAD_LIMIT_MS = 6000

interface BackdropLayerProps {
  backdrop: Backdrop
  /** L'écran noir cache le fond sans l'arrêter : il revient aussitôt. */
  hidden: boolean
  /** Durée du fondu, selon que le changement vient du média ou du texte. */
  durationMs: { media: number; theme: number }
}

/**
 * Fond de l'image, séparé du texte : changer de verset ne recharge jamais la vidéo.
 * L'ancien fond reste en place tant que le nouveau n'est pas prêt.
 */
export function BackdropLayer({ backdrop, hidden, durationMs }: BackdropLayerProps) {
  const [stored, setStored] = useState<Entry[]>(() => [{ id: 0, backdrop, ready: true, durationMs: 0 }])
  let entries = stored
  const last = stored[stored.length - 1]!
  if (last.backdrop.key !== backdrop.key) {
    const settled = stored.filter((entry) => entry.ready)
    const top = settled[settled.length - 1]!
    const fromMedia = last.backdrop.own || backdrop.own
    entries =
      top.backdrop.key === backdrop.key
        ? [...settled.slice(0, -1), { ...top, backdrop }]
        : [...settled, { id: last.id + 1, backdrop, ready: backdrop.media === null, durationMs: fromMedia ? durationMs.media : durationMs.theme }]
    setStored(entries)
  } else if (JSON.stringify(last.backdrop) !== JSON.stringify(backdrop)) {
    entries = [...stored.slice(0, -1), { ...last, backdrop }]
    setStored(entries)
  }

  const settledEntries = entries.filter((entry) => entry.ready)
  const newest = settledEntries[settledEntries.length - 1]!

  return (
    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, overflow: 'hidden', visibility: hidden ? 'hidden' : undefined }}>
      {entries.map((entry) => (
        <BackdropPicture
          key={entry.id}
          entry={entry}
          first={entry.id === 0}
          // Sous un fond transparent, l'ancien doit s'effacer lui-même.
          leavingMs={entry.id < newest.id && newest.backdrop.background === 'transparent' ? newest.durationMs : null}
          onReady={() => setStored((current) => current.map((item) => (item.id === entry.id ? { ...item, ready: true } : item)))}
          onShown={() => setStored((current) => current.filter((item) => item.id >= entry.id))}
        />
      ))}
    </div>
  )
}

interface BackdropPictureProps {
  entry: Entry
  first: boolean
  leavingMs: number | null
  onReady: () => void
  onShown: () => void
}

function BackdropPicture({ entry, first, leavingMs, onReady, onShown }: BackdropPictureProps) {
  const ref = useRef<HTMLDivElement>(null)
  const { ready, durationMs } = entry
  const { background, media } = entry.backdrop
  const url = media?.url
  const video = isVideoUrl(url)
  const mode = useContext(PreviewVideoContext)
  // Une vidéo figée n'est pas lue : elle reste nette sur le téléphone.
  const blur = hasImageBlur(media?.blur) && !(video && mode === 'still') ? media.blur : null
  const drawn = video || blur !== null
  const callbacks = useRef({ onReady, onShown })
  callbacks.current = { onReady, onShown }

  useEffect(() => {
    if (ready) return
    const done = () => callbacks.current.onReady()
    const limit = window.setTimeout(done, LOAD_LIMIT_MS)
    if (url && !drawn) {
      const image = new Image()
      image.src = verseCastAssetUrl(url)!
      image.decode().then(done, done)
    }
    return () => window.clearTimeout(limit)
  }, [ready, url, drawn])

  useLayoutEffect(() => {
    if (first || !ready) return
    const animation = durationMs > 0 ? ref.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: durationMs, easing: 'ease' }) : undefined
    const timer = window.setTimeout(() => callbacks.current.onShown(), durationMs)
    return () => {
      animation?.cancel()
      window.clearTimeout(timer)
    }
  }, [first, ready, durationMs])

  useLayoutEffect(() => {
    if (leavingMs === null) return
    const animation = ref.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: leavingMs, easing: 'ease', fill: 'forwards' })
    return () => animation?.cancel()
  }, [leavingMs])

  const picture = !media ? null : video ? (
    <LoopVideo url={media.url} onReady={ready || blur ? undefined : onReady} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: media.fit, opacity: media.opacity }} />
  ) : (
    <div
      className="vc-overlay-background-image"
      style={{
        position: 'absolute',
        inset: 0,
        backgroundImage: `url(${JSON.stringify(verseCastAssetUrl(media.url) ?? '')})`,
        backgroundSize: media.fit === 'fill' ? '100% 100%' : media.fit === 'none' ? 'auto' : media.fit,
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        opacity: media.opacity,
      }}
    />
  )

  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0, background, opacity: ready ? undefined : 0 }}>
      <div style={{ position: 'absolute', inset: 0, filter: imageAdjustCss(media?.adjust) }}>
        {media && blur ? (
          <BlurredMedia url={media.url} fit={media.fit} blur={blur} output={mode === 'output'} opacity={media.opacity} onReady={ready ? undefined : onReady}>
            {picture}
          </BlurredMedia>
        ) : (
          picture
        )}
      </div>
    </div>
  )
}
