import { clearMotion, EASE_OUT, motionOf, withMotion, type MotionProfileId, type MotionState } from './canvas-motion.js'
import type { CanvasElement } from './canvas.js'
import { addKey, colorTarget, hasFixedRest, isTrackMotion, MAX_KEY_MS, linkKeys, restValue, setTrack, trackPropertiesFor, tracksEnd, tracksFromMotion, trackValueAt, type Keyframe, type TrackMotion, type TrackProperty, type TrackValue } from './motion-tracks.js'

/** Régler un objet à un instant de son animation : ce que Design lit et écrit quand la tête de lecture est posée. */

export interface MotionInstant {
  state: MotionState
  time: number
}

const DEFAULT_END_MS = 500
const round = (value: number) => Math.round(value * 100) / 100

/** Pistes de l'objet ; une animation simple est traduite. */
export function tracksOf(element: CanvasElement, profile: MotionProfileId, state: MotionState): TrackMotion {
  const motion = motionOf(element, profile, state)
  if (!motion) return { tracks: {} }
  return isTrackMotion(motion) ? motion : tracksFromMotion(element, motion, state === 'out' ? 'out' : 'in')
}

const endOf = (motion: TrackMotion) => tracksEnd(motion.tracks) || DEFAULT_END_MS

/** À cet instant, la propriété vaut celle de l'objet : la changer change l'objet lui-même. */
export function isAtRest(motion: TrackMotion, property: TrackProperty, { state, time }: MotionInstant): boolean {
  const keys = motion.tracks[property]
  if (!keys?.length) return state === 'in' ? time >= endOf(motion) : time <= 0
  return (state !== 'in' && time <= keys[0]!.time) || (state !== 'out' && time === keys[keys.length - 1]!.time)
}

/** L'animation part de cette valeur, et elle ne se règle pas : rien à écrire ici. */
export const isLocked = (motion: TrackMotion, property: TrackProperty, instant: MotionInstant) =>
  hasFixedRest(property) && instant.state !== 'in' && instant.time <= (motion.tracks[property]?.[0]?.time ?? 0)

/** L'objet tel qu'il se montre à cet instant, sans son échelle. */
export function poseElement(element: CanvasElement, profile: MotionProfileId, instant: MotionInstant): CanvasElement {
  const motion = tracksOf(element, profile, instant.state)
  const at = (property: TrackProperty) => (motion.tracks[property] ? trackValueAt(element, instant.state, property, motion.tracks[property], instant.time) : restValue(element, property))
  const color = at('color') as string
  const target = colorTarget(element)
  return {
    ...element,
    x: element.x + (at('x') as number),
    y: element.y + (at('y') as number),
    width: at('width') as number,
    height: at('height') as number,
    rotation: at('rotation') as number,
    opacity: at('opacity') as number,
    radius: at('radius') as number,
    fill: target === 'fill' && element.fill.type === 'solid' ? { ...element.fill, color } : element.fill,
    text: target === 'text' && element.text ? { ...element.text, color } : element.text,
  }
}

export function scaleAt(element: CanvasElement, profile: MotionProfileId, { state, time }: MotionInstant): number {
  const keys = tracksOf(element, profile, state).tracks.scale
  return keys ? (trackValueAt(element, state, 'scale', keys, time) as number) : 1
}

function restWith(element: CanvasElement, property: TrackProperty, value: TrackValue): CanvasElement {
  if (hasFixedRest(property)) return element
  if (property === 'color') {
    if (element.fill.type === 'solid') return { ...element, fill: { ...element.fill, color: String(value) } }
    return element.text ? { ...element, text: { ...element.text, color: String(value) } } : element
  }
  const origin = property === 'x' || property === 'y' ? element[property] : 0
  return { ...element, [property]: round(origin + Number(value)) }
}

/** Temps laissé pour revenir au repos, quand une valeur est posée sur la fin. */
const RETURN_MS = 200

/**
 * Écrit une valeur à un instant : dans l'objet s'il y est au repos, sinon dans une image clé, créée au besoin.
 * Après la fin d'une entrée, l'animation se prolonge : l'ancienne fin devient une image clé comme une autre.
 */
export function setValueAt(element: CanvasElement, profile: MotionProfileId, instant: MotionInstant, property: TrackProperty, value: TrackValue): CanvasElement {
  const { state, time } = instant
  const motion = tracksOf(element, profile, state)
  if (isLocked(motion, property, instant)) return element
  const existing = motion.tracks[property]
  const key = (at: number, own: TrackValue | null): Keyframe => ({ time: at, value: own, easing: EASE_OUT })
  const write = (target: CanvasElement, keys: Keyframe[]) => withMotion(target, profile, state, setTrack(motion, property, linkKeys(target, state, property, keys)))
  const typed = typeof value === 'number' ? (property === 'scale' || property === 'opacity' || property === 'reveal' ? Math.round(value * 1000) / 1000 : round(value)) : value
  const last = existing?.[existing.length - 1]?.time ?? endOf(motion)
  const beyond = state !== 'out' && time > last && existing !== undefined

  if (isAtRest(motion, property, instant) || beyond) {
    if (hasFixedRest(property)) {
      // Leur repos ne se règle pas : la valeur se pose ici, et l'objet y revient juste après.
      const back = Math.min(MAX_KEY_MS, time + RETURN_MS)
      const before = (existing ?? []).filter((item) => item.time !== time).map((item) => ({ ...item, value: item.value ?? restValue(element, property) }))
      return back > time ? write(element, [...before, key(time, typed), key(back, null)]) : element
    }
    const settled = restWith(element, property, value)
    if (!existing) return settled
    // Une position est un écart avec l'objet : le déplacer ici ne doit pas déplacer les autres instants.
    const moved = property === 'x' || property === 'y' ? Number(value) : 0
    const others = existing.map((item) => {
      const own = item.value ?? (beyond && item.time === last ? restValue(element, property) : null)
      return { ...item, value: typeof own === 'number' ? round(own - moved) : own }
    })
    return write(settled, beyond ? [...others, key(time, null)] : others)
  }

  if (existing) {
    const placed = existing.some((item) => item.time === time) ? existing : addKey(element, state, property, existing, time)
    return write(element, placed.map((item) => (item.time === time ? { ...item, value: typed } : item)))
  }
  const end = endOf(motion)
  return write(element, state === 'in' ? [key(time, typed), key(end, null)] : state === 'out' ? [key(0, null), key(time, typed)] : [key(0, null), key(time, typed), key(end > time ? end : time * 2, null)])
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Applique à l'objet ce qui a été changé sur sa pose : ce qui s'anime va dans les images clés, le reste
 * (texte, nom, ombre…) dans l'objet.
 */
export function writePose(element: CanvasElement, profile: MotionProfileId, instant: MotionInstant, edited: CanvasElement): CanvasElement {
  const before = poseElement(element, profile, instant)
  const colorOf = (item: CanvasElement) => restValue(item, 'color')
  const solid = edited.fill.type === 'solid' && element.fill.type === 'solid'
  const target = colorTarget(element)
  let result: CanvasElement = {
    ...edited,
    x: element.x,
    y: element.y,
    width: element.width,
    height: element.height,
    rotation: element.rotation,
    opacity: element.opacity,
    radius: element.radius,
    fill: same(edited.fill, before.fill) ? element.fill : solid && edited.fill.type === 'solid' && element.fill.type === 'solid' ? { ...edited.fill, color: element.fill.color } : edited.fill,
    text: target === 'text' && edited.text && element.text ? { ...edited.text, color: element.text.color } : edited.text,
  }
  const possible = new Set(trackPropertiesFor(element))
  for (const property of ['x', 'y', 'width', 'height', 'rotation', 'opacity', 'radius'] as const) {
    if (edited[property] === before[property]) continue
    if (!possible.has(property)) result = { ...result, [property]: edited[property] }
    else result = setValueAt(result, profile, instant, property, property === 'x' || property === 'y' ? edited[property] - result[property] : edited[property])
  }
  const recolored = target === 'fill' ? solid : target === 'text' && edited.text !== null
  return recolored && colorOf(edited) !== colorOf(before) ? setValueAt(result, profile, instant, 'color', colorOf(edited)) : result
}

/** Instants des images clés d'un objet, dans l'ordre, pour passer de l'une à l'autre. */
export const keyTimes = (motion: TrackMotion | null): number[] => [...new Set(Object.values(motion?.tracks ?? {}).flatMap((keys) => (keys ?? []).map((key) => key.time)))].sort((a, b) => a - b)

/** Déplace ensemble toutes les images clés d'un instant. */
export function moveInstant(element: CanvasElement, state: MotionState, motion: TrackMotion, from: number, to: number): TrackMotion {
  return {
    ...motion,
    tracks: Object.fromEntries(
      Object.entries(motion.tracks).map(([property, keys]) => {
        const busy = keys.some((key) => key.time === to)
        return [property, busy ? keys : linkKeys(element, state, property as TrackProperty, keys.map((key) => (key.time === from ? { ...key, time: to } : key)))]
      }),
    ),
  }
}

/**
 * Retire les images clés d'un instant, sur une piste ou sur toutes. Une image clé restée seule ne fait rien
 * bouger : sa piste part avec elle, et l'animation quand il n'en reste aucune.
 */
export function removeKeys(element: CanvasElement, profile: MotionProfileId, { state, time }: MotionInstant, only?: TrackProperty): CanvasElement {
  let motion = tracksOf(element, profile, state)
  for (const [name, keys] of Object.entries(motion.tracks)) {
    const property = name as TrackProperty
    const kept = keys.filter((key) => key.time !== time)
    if (kept.length === keys.length || (only && only !== property)) continue
    motion = setTrack(motion, property, kept.length > 1 ? linkKeys(element, state, property, kept) : null)
  }
  return Object.keys(motion.tracks).length > 0 ? withMotion(element, profile, state, motion) : clearMotion(element, profile, state)
}
