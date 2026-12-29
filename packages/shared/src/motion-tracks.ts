import { EASE_OUT, easeAt, easingCss, insetFor, motionNeutral, textOverflowOf, type Easing, type LayerMotion, type MotionFrame, type MotionPlay, type MotionSide, type MotionState } from './canvas-motion.js'
import { hexToRgba } from './content-panes.js'
import { CANVAS_POLYGONS, type CanvasElement } from './canvas.js'

/** Images clés : une piste par propriété, chacune avec ses propres instants. Aucun accès à la page : tout se teste. */

export const TRACK_PROPERTIES = [
  { id: 'x', label: 'Position X', unit: 'px', min: -4000, max: 6000, step: 1 },
  { id: 'y', label: 'Position Y', unit: 'px', min: -4000, max: 6000, step: 1 },
  { id: 'width', label: 'Largeur', unit: 'px', min: 0, max: 6000, step: 1 },
  { id: 'height', label: 'Hauteur', unit: 'px', min: 0, max: 6000, step: 1 },
  { id: 'scale', label: 'Échelle', unit: '%', min: 0, max: 5, step: 0.01 },
  { id: 'rotation', label: 'Rotation', unit: '°', min: -1080, max: 1080, step: 1 },
  { id: 'opacity', label: 'Opacité', unit: '%', min: 0, max: 1, step: 0.01 },
  { id: 'color', label: 'Couleur', unit: '', min: 0, max: 0, step: 0 },
  { id: 'radius', label: 'Arrondi', unit: 'px', min: 0, max: 1000, step: 1 },
  { id: 'reveal', label: 'Volet', unit: '%', min: 0, max: 1, step: 0.01 },
  { id: 'blur', label: 'Flou', unit: 'px', min: 0, max: 40, step: 1 },
] as const
export type TrackProperty = (typeof TRACK_PROPERTIES)[number]['id']

export type TrackValue = number | string

export interface Keyframe {
  /** Millisecondes depuis le début de l'état. */
  time: number
  /** `null` : la valeur de l'objet au repos. `x` et `y` sont des écarts avec sa place, pour le suivre s'il est déplacé. */
  value: TrackValue | null
  /** Courbe vers l'image clé suivante ; sans effet sur la dernière. */
  easing: Easing
}

export type MotionTracks = Partial<Record<TrackProperty, Keyframe[]>>

export interface TrackMotion {
  tracks: MotionTracks
  /** Bord d'où le volet découvre l'objet. Absent : la gauche. */
  side?: MotionSide
}

export const MAX_KEY_MS = 15000
export const MAX_KEYS_PER_TRACK = 40

export const isTrackMotion = (motion: LayerMotion | TrackMotion | null | undefined): motion is TrackMotion => Boolean(motion && 'tracks' in motion)

export const propertyOf = (id: TrackProperty) => TRACK_PROPERTIES.find((property) => property.id === id)!

const keysOf = (tracks: MotionTracks) => Object.values(tracks).flatMap((keys) => keys ?? [])
export const tracksStart = (tracks: MotionTracks) => (keysOf(tracks).length === 0 ? 0 : Math.min(...keysOf(tracks).map((key) => key.time)))
export const tracksEnd = (tracks: MotionTracks) => Math.max(0, ...keysOf(tracks).map((key) => key.time))

/** Ce que la couleur anime : le fond uni, sinon le texte. */
export const colorTarget = (element: CanvasElement): 'fill' | 'text' | null => (element.fill.type === 'solid' ? 'fill' : element.text ? 'text' : null)

/** Propriétés qui ont un effet sur cet objet. */
export const trackPropertiesFor = (element: CanvasElement): TrackProperty[] =>
  TRACK_PROPERTIES.map(({ id }) => id).filter((id) => (id === 'color' ? colorTarget(element) !== null : id === 'radius' ? element.shape === 'rect' : true))

/** Échelle, volet et flou n'existent que dans l'animation : leur repos ne se règle pas. */
export const hasFixedRest = (property: TrackProperty) => property === 'scale' || property === 'reveal' || property === 'blur'

/** Valeur au repos : celle du dessin. */
export function restValue(element: CanvasElement, property: TrackProperty): TrackValue {
  if (property === 'x' || property === 'y' || property === 'blur') return 0
  if (property === 'scale' || property === 'reveal') return 1
  if (property === 'color') return element.fill.type === 'solid' ? element.fill.color : (element.text?.color ?? '#ffffff')
  return element[property]
}

/** Écart de la valeur enregistrée avec celle que l'on lit : une position se lit sur la page. */
export const trackOrigin = (element: CanvasElement, property: TrackProperty) => (property === 'x' || property === 'y' ? element[property] : 0)

/** Une entrée finit au repos, une sortie en part, un changement de texte fait les deux. */
export const isLinked = (state: MotionState, index: number, count: number) => (state !== 'out' && index === count - 1) || (state !== 'in' && index === 0)

/** Range les images clés et rattache les bouts au dessin. Une image clé détachée garde la valeur qu'elle montrait. */
export function linkKeys(element: CanvasElement, state: MotionState, property: TrackProperty, keys: Keyframe[]): Keyframe[] {
  const sorted = [...keys].sort((a, b) => a.time - b.time)
  return sorted.map((key, index) => ({ ...key, value: isLinked(state, index, sorted.length) ? null : (key.value ?? restValue(element, property)) }))
}

const channels = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16))

function mix(from: TrackValue, to: TrackValue, progress: number): TrackValue {
  if (typeof from === 'number' && typeof to === 'number') return from + (to - from) * progress
  const [a, b] = [channels(String(from)), channels(String(to))]
  return `#${a.map((value, index) => Math.round(Math.min(255, Math.max(0, value + (b[index]! - value) * progress))).toString(16).padStart(2, '0')).join('')}`
}

const curveSide = (state: MotionState) => (state === 'out' ? 'out' : 'in')

/** Valeur d'une piste à un instant ; exacte sur chaque image clé. */
export function trackValueAt(element: CanvasElement, state: MotionState, property: TrackProperty, keys: Keyframe[], time: number): TrackValue {
  const rest = restValue(element, property)
  const linked = linkKeys(element, state, property, keys)
  const next = linked.findIndex((key) => key.time > time)
  if (linked.length === 0) return rest
  if (next === 0) return linked[0]!.value ?? rest
  const before = linked[next < 0 ? linked.length - 1 : next - 1]!
  if (next < 0 || before.time === time) return before.value ?? rest
  const after = linked[next]!
  const value = mix(before.value ?? rest, after.value ?? rest, easeAt(before.easing, (time - before.time) / (after.time - before.time), curveSide(state)))
  if (typeof value === 'string') return value
  const { min, max } = propertyOf(property)
  return property === 'x' || property === 'y' ? value : Math.min(max, Math.max(min, value))
}

// --- Images clés pour le navigateur -----------------------------------------------------------

const FRAME_MS = 1000 / 60
const MAX_SAMPLES = 480
const round = (value: number) => Number(value.toFixed(4))

/**
 * Largeur, hauteur et opacité suivent les courbes du navigateur. Position, échelle et rotation forment un seul
 * `transform` ; couleur et arrondi se posent à l'intérieur de l'objet : ceux-là sont calculés image par image,
 * et toujours à l'instant exact de chaque image clé.
 */
export function tracksPlay(element: CanvasElement, { tracks, side = 'left' }: TrackMotion, state: MotionState, surface: 'object' | 'backdrop', delay: number): MotionPlay {
  const total = tracksEnd(tracks)
  const at = (property: TrackProperty, time: number) => trackValueAt(element, state, property, tracks[property] ?? [], time)
  const has = (...properties: TrackProperty[]) => properties.some((property) => tracks[property]?.length)
  const frames: MotionFrame[] = []

  // Un calque de flou en étoile est déjà découpé à sa forme : il s'estompe au lieu de suivre le volet.
  const fadesWithReveal = surface === 'backdrop' && has('reveal') && Boolean(CANVAS_POLYGONS[element.shape])

  const native = (property: 'width' | 'height' | 'opacity' | 'blur', css: (value: number) => string | number) => {
    if (!has(property)) return
    const keys = linkKeys(element, state, property, tracks[property]!)
    const pose = (time: number, easing: string) => frames.push({ offset: time / total, easing, [property === 'blur' ? 'filter' : property]: css(at(property, time) as number) })
    if (keys[0]!.time > 0) pose(0, 'linear')
    keys.forEach((key, index) => {
      const following = keys[index + 1]
      pose(key.time, following ? easingCss(key.easing) : 'linear')
      if (!following || key.easing.type === 'bezier') return
      for (let time = key.time + FRAME_MS; time < following.time; time += FRAME_MS) pose(time, 'linear')
    })
    if (keys[keys.length - 1]!.time < total) pose(total, 'linear')
  }

  if (total > 0) {
    native('width', (value) => `${round(value)}px`)
    native('height', (value) => `${round(value)}px`)
    if (!fadesWithReveal) native('opacity', round)
    if (surface === 'object') native('blur', (value) => `blur(${round(value)}px)`)

    const moves = has('x', 'y', 'scale', 'rotation')
    const target = surface === 'object' && has('color') ? colorTarget(element) : null
    const clips = surface === 'object' && element.text !== null && has('width', 'height')
    const sampled = (time: number): MotionFrame => ({
      offset: time / total,
      easing: 'linear',
      ...(moves ? { transform: `translate(${round(at('x', time) as number)}px, ${round(at('y', time) as number)}px) rotate(${round(at('rotation', time) as number)}deg) scale(${round(at('scale', time) as number)})` } : {}),
      ...(fadesWithReveal ? { opacity: round((at('opacity', time) as number) * (at('reveal', time) as number)) } : has('reveal') ? { clipPath: insetFor(element, side, 1 - (at('reveal', time) as number)) } : {}),
      ...(has('radius') ? { '--vc-motion-radius': `${round(at('radius', time) as number)}px` } : {}),
      ...(target === 'fill' ? { '--vc-motion-fill': hexToRgba(at('color', time) as string, element.fill.type === 'solid' ? element.fill.opacity : 1) } : {}),
      ...(target === 'text' ? { '--vc-motion-text': at('color', time) as string } : {}),
      // Le texte garde sa taille finale : le cadre le découvre, et ne laisse dépasser les ombres qu'une fois presque ouvert.
      ...(clips ? { '--vc-motion-clip': `inset(${round(-textOverflowOf(element) * Math.min(1, (at('width', time) as number) / element.width, (at('height', time) as number) / element.height) ** 8)}px)` } : {}),
    })
    if (moves || target || clips || has('radius', 'reveal')) {
      const step = Math.max(FRAME_MS, total / MAX_SAMPLES)
      const times = new Set([0, total, ...keysOf(tracks).map((key) => key.time)])
      for (let time = step; time < total; time += step) times.add(time)
      for (const time of times) frames.push(sampled(time))
    }
    frames.sort((a, b) => a.offset! - b.offset!)
  }

  return { direction: curveSide(state), frames, neutral: motionNeutral(element), duration: total, delay, easing: 'linear' }
}

// --- Modifications ----------------------------------------------------------------------------

export const setTrack = (motion: TrackMotion, property: TrackProperty, keys: Keyframe[] | null): TrackMotion => {
  const { [property]: _old, ...others } = motion.tracks
  return { ...motion, tracks: keys && keys.length > 0 ? { ...others, [property]: keys } : others }
}

/** Point de départ parlant : une piste où tout vaut le repos ne montrerait rien. */
function awayValue(element: CanvasElement, state: MotionState, property: TrackProperty): TrackValue {
  const rest = restValue(element, property)
  if (property === 'x') return -120
  if (property === 'y') return 60
  if (property === 'scale') return state === 'change' ? 1.06 : 0.8
  if (property === 'rotation') return element.rotation - 15
  if (property === 'blur') return 20
  return property === 'color' ? rest : 0
}

/** Nouvelle piste, calée sur la durée des autres. */
export function createTrack(element: CanvasElement, state: MotionState, property: TrackProperty, tracks: MotionTracks): Keyframe[] {
  const end = tracksEnd(tracks) || 500
  const key = (time: number, value: TrackValue): Keyframe => ({ time, value, easing: EASE_OUT })
  const away = awayValue(element, state, property)
  const rest = restValue(element, property)
  const keys = state === 'in' ? [key(0, away), key(end, rest)] : state === 'out' ? [key(0, rest), key(end, away)] : [key(0, rest), key(Math.round(end / 2), away), key(end, rest)]
  return linkKeys(element, state, property, keys)
}

/** Ajoute une image clé sans changer le mouvement : elle prend la valeur du moment. */
export function addKey(element: CanvasElement, state: MotionState, property: TrackProperty, keys: Keyframe[], time: number): Keyframe[] {
  if (keys.length >= MAX_KEYS_PER_TRACK || keys.some((key) => key.time === time)) return keys
  const before = [...keys].reverse().find((key) => key.time < time)
  return linkKeys(element, state, property, [...keys, { time, value: trackValueAt(element, state, property, keys, time), easing: before?.easing ?? EASE_OUT }])
}

/** Décale tout, sans jamais dépasser les bords du temps. */
export function shiftTracks(motion: TrackMotion, ms: number): TrackMotion {
  const { tracks } = motion
  const by = Math.min(MAX_KEY_MS - tracksEnd(tracks), Math.max(-tracksStart(tracks), ms))
  return { ...motion, tracks: Object.fromEntries(Object.entries(tracks).map(([property, keys]) => [property, keys.map((key) => ({ ...key, time: key.time + by }))])) }
}

/** Traduit une animation simple en pistes, sans changer ce que l'on voit. */
export function tracksFromMotion(element: CanvasElement, motion: LayerMotion, state: 'in' | 'out'): TrackMotion {
  const { effect, delay, duration, easing } = motion
  const physics = easing.type !== 'bezier'
  const track = (property: TrackProperty, away: TrackValue, curve: Easing, from = delay, to = delay + duration) => {
    const [first, last] = state === 'in' ? [away, restValue(element, property)] : [restValue(element, property), away]
    return { [property]: linkKeys(element, state, property, [{ time: from, value: first, easing: curve }, { time: to, value: last, easing: curve }]) }
  }
  if (effect.type === 'wipe') return { side: effect.side, tracks: track('reveal', 0, easing) }
  // Un objet qui rebondit finit d'apparaître avant de s'immobiliser, comme dans l'animation simple.
  const fade = Math.round(duration * 0.35)
  const opacity = !physics ? track('opacity', 0, easing) : state === 'in' ? track('opacity', 0, EASE_OUT, delay, delay + fade) : track('opacity', 0, EASE_OUT, delay + duration - fade)
  if (effect.type === 'fade') return { tracks: opacity }
  if (effect.type === 'blur') return { tracks: { ...opacity, ...track('blur', effect.amount, easing) } }
  if (effect.type === 'scale') return { tracks: { ...opacity, ...track('scale', effect.from, easing) } }
  const horizontal = effect.side === 'left' || effect.side === 'right'
  const distance = effect.side === 'left' || effect.side === 'top' ? -effect.distance : effect.distance
  return { tracks: { ...opacity, ...track(horizontal ? 'x' : 'y', distance, easing) } }
}
