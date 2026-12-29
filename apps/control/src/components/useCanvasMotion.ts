import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import {
  advanceLayers,
  animatedBy,
  buildCanvasValues,
  contentKindOf,
  keepKeys,
  leaveMs,
  motionEnd,
  motionOf,
  motionPhase,
  passMotion,
  resolveSceneTheme,
  resumePlay,
  sameMoment,
  type CanvasDesign,
  type DisplayState,
  type MotionLayer,
  type MotionLayers,
  type MotionMoment,
  type MotionPass,
  type MotionPhase,
  type MotionPlay,
  type MotionPose,
  type MotionProfileId,
  type MotionState,
  type ThemeConfig,
} from '@verse-cast/shared'

/** Copie identique dans apps/control et apps/renderer. */

/** Marge laissée au navigateur pour dessiner la dernière image avant de retirer l'animation. */
const SETTLE_MS = 60

/** Instant que Design montre à l'arrêt ; jamais fourni sur une sortie. */
export const MotionScrubContext = createContext<{ state: MotionState; time: number } | null>(null)

const start = (target: HTMLElement, play: MotionPlay, fill: FillMode) =>
  target.animate(play.frames as Keyframe[], { duration: play.duration, delay: play.delay, easing: play.easing, fill })

/** Aspect du moment ; une variable CSS se lit à part. */
const poseOf = (target: HTMLElement, play: MotionPlay): MotionPose => {
  const style = getComputedStyle(target)
  return Object.fromEntries(animatedBy(play).map((name) => [name, name.startsWith('--') ? style.getPropertyValue(name) : style[name as 'opacity']]))
}

/**
 * Joue une animation chaque fois que `id` change. Si la précédente n'est pas finie, la suivante part de
 * l'aspect du moment. `id` nul : l'objet reprend aussitôt son aspect normal.
 */
export function useMotionPlay(ref: RefObject<HTMLElement | null>, id: string | null, play: () => MotionPlay | null, scrubs = true): void {
  const lastRef = useRef<{ id: string | null; play: MotionPlay | null; animation: Animation | null }>({ id: null, play: null, animation: null })
  const context = useContext(MotionScrubContext)
  // Le passage d'un texte au suivant n'appartient à aucune piste.
  const scrub = scrubs ? context : null
  useLayoutEffect(() => {
    const target = ref.current
    const last = lastRef.current
    if (!target) return
    if (scrub) {
      // À l'arrêt sur un instant, l'animation est refaite à chaque réglage, avec le même moteur que la lecture.
      last.animation?.cancel()
      const still = play()
      const animation = still && still.duration + still.delay > 0 ? start(target, still, 'both') : null
      animation?.pause()
      if (animation) animation.currentTime = scrub.time
      lastRef.current = { id, play: null, animation }
      return
    }
    if (last.animation && !last.play) {
      last.animation.cancel()
      last.animation = null
    }
    if (last.id === id) return
    let next = id === null ? null : play()
    if (last.animation && last.play) {
      const unfinished = last.animation.playState === 'running' || last.play.direction === 'out'
      if (next && unfinished) {
        next = resumePlay(next, poseOf(target, last.play), animatedBy(last.play))
      }
      last.animation.cancel()
    }
    const animation =
      next && next.duration + next.delay > 0
        ? start(target, next, next.direction === 'in' ? 'backwards' : 'both')
        : null
    lastRef.current = { id, play: next, animation }
  })
}

/** Contenu à dessiner, avec le dessin qui va avec : un chant garde le sien pendant qu'il sort. */
export interface MotionFrame {
  design: CanvasDesign
  theme: ThemeConfig
  shown: Pick<DisplayState, 'mode' | 'verses' | 'layout' | 'next' | 'publicBlack' | 'stageName' | 'serviceName'>
  contentKey: string
}

/** Entrée demandée dès le montage, après un écran vide. */
export interface MotionEntrance {
  delayMs: number
}

interface Stored {
  moment: MotionMoment
  phase: MotionPhase
  /** Attente ajoutée aux objets arrivés avec le passage `run`. */
  wait: { run: number; ms: number }
  layers: MotionLayers<MotionFrame>
}

const EMPTY: MotionLayers<MotionFrame> = { run: 0, current: [], leaving: [], changed: new Set(), arrived: new Map() }

interface MotionLayersOptions {
  moment: MotionMoment
  profile: MotionProfileId
  cut: boolean
  entrance: MotionEntrance | null
  /** Attente avant une entrée, le temps que l'écran d'accueil s'efface. */
  waitMs: number
}

const leavingMs = ({ element, frame, phase }: MotionLayer<MotionFrame> & MotionPass, profile: MotionProfileId) => motionEnd(passMotion(element, frame.design, frame.theme, profile, phase, 'out'))

/** Suit les contenus successifs. `fresh` : objets visibles maintenant, avec leurs clés neuves. */
export function useMotionLayers(fresh: MotionLayer<MotionFrame>[], { moment, profile, cut, entrance, waitMs }: MotionLayersOptions) {
  const [stored, setStored] = useState<Stored>(() => ({
    moment,
    phase: entrance ? 'in' : 'none',
    wait: { run: 1, ms: entrance?.delayMs ?? 0 },
    layers: advanceLayers(EMPTY, fresh, entrance ? 'in' : 'none'),
  }))
  const drawnRef = useRef(stored.layers)
  const timersRef = useRef(new Set<number>())

  let now = stored
  if (!sameMoment(stored.moment, moment)) {
    const phase = motionPhase(stored.moment, moment, cut)
    const advanced = advanceLayers(drawnRef.current, fresh, phase)
    const layers = { ...advanced, leaving: advanced.leaving.filter((layer) => layer.run !== advanced.run || leavingMs(layer, profile) > 0) }
    now = { moment, phase, layers, wait: phase === 'in' ? { run: layers.run, ms: waitMs } : stored.wait }
    setStored(now)
  }

  // Une heure qui tourne ou un réglage de Design redessine le contenu sans rien rejouer.
  const current = keepKeys(now.layers, fresh)
  const keys = new Set(current.map((layer) => layer.key))
  const layers = { ...now.layers, current, leaving: now.layers.leaving.filter((layer) => !keys.has(layer.key)) }
  useLayoutEffect(() => {
    drawnRef.current = layers
  })

  const { run } = now.layers
  useEffect(() => {
    const timers = timersRef.current
    const { leaving, arrived, changed } = now.layers
    const after = (ms: number, change: (layers: MotionLayers<MotionFrame>) => Partial<MotionLayers<MotionFrame>>) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer)
        setStored((state) => ({ ...state, layers: { ...state.layers, ...change(state.layers) } }))
      }, ms)
      timers.add(timer)
    }
    for (const layer of leaving) {
      if (layer.run === run) after(leavingMs(layer, profile), (state) => ({ leaving: state.leaving.filter((item) => item.key !== layer.key || item.run !== run) }))
    }
    const reacting = now.layers.current.filter((layer) => changed.has(layer.key))
    if (reacting.length > 0) {
      const longest = Math.max(...reacting.map(({ element }) => motionEnd(motionOf(element, profile, 'change'))))
      after(longest + SETTLE_MS, (state) => (state.run === run ? { changed: new Set() } : {}))
    }
    const entering = now.layers.current.filter((layer) => arrived.get(layer.key)?.run === run)
    if (entering.length === 0) return
    const longest = Math.max(...entering.map(({ element, frame }) => motionEnd(passMotion(element, frame.design, frame.theme, profile, now.phase, 'in'))))
    // Une fois entré, un objet masqué puis remontré ne doit pas rejouer son entrée.
    after(longest + now.wait.ms + SETTLE_MS, (state) => ({ arrived: new Map([...state.arrived].filter(([, pass]) => pass.run !== run)) }))
    // Un passage se programme une seule fois : la suite ne doit pas annuler les sorties en cours.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run])
  useEffect(() => {
    const timers = timersRef.current
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
      timers.clear()
    }
  }, [])

  return { ...layers, phase: now.phase, waitFor: (pass: MotionPass) => (pass.run === now.wait.run ? now.wait.ms : 0) }
}

/** Temps que l'écran d'accueil doit laisser aux objets qui sortent. */
export function useWelcomeDelay(state: DisplayState): number {
  const previousRef = useRef(state)
  const visible = state.welcome !== undefined
  const [stored, setStored] = useState({ visible, delayMs: 0 })
  let now = stored
  if (visible !== stored.visible) {
    const previous = previousRef.current
    const kind = previous.mode === 'verse' ? contentKindOf(previous.verses) : null
    const design = kind === 'verse' || kind === 'song' ? resolveSceneTheme(previous, kind).canvas : null
    now = { visible, delayMs: visible && design && state.motionProfile ? leaveMs(design, state.motionProfile, previous, buildCanvasValues(previous)) : 0 }
    setStored(now)
  }
  useEffect(() => {
    previousRef.current = state
  })
  return now.delayMs
}
