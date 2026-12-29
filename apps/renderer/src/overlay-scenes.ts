import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { contentKindOf, findTextFit, joinsMotion, resolveContentTheme, WELCOME_FADE_MS, type SceneKind, type DisplayState } from '@verse-cast/shared'

interface Scene {
  id: number
  kind: SceneKind
  /** Scène quittée, figée le temps du fondu. */
  outgoing: { kind: SceneKind; state: DisplayState } | null
  /** Scène ouverte après un écran vide : ses objets animés doivent entrer. */
  entrance: { delayMs: number } | null
}

/**
 * Copie identique dans apps/control et apps/renderer.
 * Versets et chants ont chacun leur scène : passer de l'un à l'autre fond deux images complètes,
 * fond compris, au lieu de changer brusquement le style du texte encore visible.
 */
export function useContentScenes(state: DisplayState): Scene & { durationMs: number; keyOf: (kind: SceneKind) => SceneKind } {
  const hidden = state.mode !== 'verse'
  const kind = hidden ? null : contentKindOf(state.verses)
  const joined = joinsMotion(state.theme, state.motionProfile)
  // Animés objet par objet, versets et chants partagent la scène : aucun fondu de l'image entière.
  const keyOf = (item: SceneKind) => (joined && item === 'song' ? 'verse' : item)
  const [stored, setStored] = useState<Scene>(() => ({ id: 0, kind: kind ?? 'verse', outgoing: null, entrance: null }))
  const previousRef = useRef(state)

  let scene = stored
  const durationMs = Math.max(0, resolveContentTheme(state.theme, kind ?? stored.kind).transitionMs ?? 0)
  if (kind && keyOf(kind) !== keyOf(stored.kind)) {
    const previous = previousRef.current
    const fades = state.transition !== 'cut' && durationMs > 0 && previous.mode === 'verse' && previous.verses.length > 0
    scene = {
      id: stored.id + 1,
      kind,
      outgoing: fades ? { kind: stored.kind, state: { ...previous, timer: undefined } } : null,
      entrance: previous.mode === 'empty' && previous.motionProfile && state.transition !== 'cut' ? { delayMs: previous.welcome ? WELCOME_FADE_MS : 0 } : null,
    }
    setStored(scene)
  } else if (kind && kind !== stored.kind) {
    scene = { ...stored, kind }
    setStored(scene)
  } else if (hidden && stored.outgoing) {
    // L'écran noir n'attend jamais la fin d'un fondu.
    scene = { ...stored, outgoing: null }
    setStored(scene)
  }

  useEffect(() => {
    previousRef.current = state
  })

  const fading = scene.outgoing !== null
  useEffect(() => {
    if (!fading) return
    const timer = window.setTimeout(() => setStored((current) => ({ ...current, outgoing: null })), durationMs)
    return () => window.clearTimeout(timer)
  }, [scene.id, fading, durationMs])

  return { ...scene, durationMs, keyOf }
}

/**
 * Ce qui porte le fondu. Une scène translucide est dessinée à part, puis posée : un objet fusionné
 * ou un flou n'y voit plus le fond. S'il y en a, chaque objet s'estompe donc lui-même.
 */
function fadeTargets(scene: HTMLElement): Element[] {
  const layer = scene.querySelector('[data-canvas-layer]')
  if (!layer?.querySelector('[data-mixes]')) return [scene]
  return [...layer.children, ...[...layer.parentElement!.children].filter((element) => element !== layer)]
}

/** Fondu d'une scène entière : `in` apparaît, `out` disparaît, `none` reste. */
export function useSceneFade(direction: 'in' | 'out' | 'none', durationMs: number) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (direction === 'none' || !ref.current) return
    // L'autre borne est l'opacité propre à chaque objet.
    const frames = [{ opacity: 0, offset: direction === 'in' ? 0 : 1 }]
    const animations = fadeTargets(ref.current).map((target) => target.animate(frames, { duration: durationMs, easing: 'ease', fill: 'forwards' }))
    return () => animations.forEach((animation) => animation.cancel())
  }, [direction, durationMs])
  return ref
}

/** Réduit le texte du bloc jusqu'à ce que ses éléments tiennent dans sa hauteur et sa largeur. */
export function useTextFit(enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = ref.current
    if (!box) return
    let active = true
    const fit = () => {
      if (!active) return
      const first = box.firstElementChild as HTMLElement | null
      const last = box.lastElementChild as HTMLElement | null
      if (!first || !last) return
      const apply = (value: number) => box.style.setProperty('--vc-fit', String(value))
      const style = getComputedStyle(box)
      const room =
        box.clientHeight - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom)
      apply(
        enabled
          ? findTextFit((value) => {
              apply(value)
              return (
                last.offsetTop + last.offsetHeight - first.offsetTop > room + 0.5 ||
                last.scrollHeight > last.clientHeight + 1 ||
                last.scrollWidth > last.clientWidth + 1 ||
                box.scrollWidth > box.clientWidth + 1
              )
            })
          : 1,
      )
    }
    fit()
    // Une police web peut arriver après le premier affichage et changer la hauteur.
    document.fonts?.addEventListener('loadingdone', fit)
    void document.fonts?.ready.then(fit)
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit)
    observer?.observe(box.parentElement ?? box)
    return () => {
      active = false
      document.fonts?.removeEventListener('loadingdone', fit)
      observer?.disconnect()
    }
  })
  return ref
}
