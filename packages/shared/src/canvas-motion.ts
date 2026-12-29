import { CANVAS_POLYGONS, isElementShown, type CanvasDesign, type CanvasElement, type CanvasValues } from './canvas.js'
import { hexToRgba } from './content-panes.js'
import { isTrackMotion, shiftTracks, tracksEnd, tracksPlay, tracksStart, colorTarget, type TrackMotion } from './motion-tracks.js'
import type { DisplayState } from './types.js'

/** Animations d'entrée et de sortie des objets d'un canevas. Aucun accès à la page : tout se teste. */

export const MOTION_PROFILES = [
  { id: 'screen', label: 'Écran' },
  { id: 'obs', label: 'OBS' },
] as const
/** Réglages séparés pour la salle et pour la vidéo, gardés dans le même thème. */
export type MotionProfileId = (typeof MOTION_PROFILES)[number]['id']

export type BezierEasing = { type: 'bezier'; x1: number; y1: number; x2: number; y2: number }
/** Une seule courbe de Bézier ne peut ni osciller ni rebondir : ces deux-là sont des fonctions. */
export type Easing = BezierEasing | { type: 'elastic' } | { type: 'bounce' }

/** Côté d'où l'objet arrive, ou vers lequel il part. */
export const MOTION_SIDES = ['left', 'right', 'top', 'bottom'] as const
export type MotionSide = (typeof MOTION_SIDES)[number]

export type MotionEffect =
  | { type: 'fade' }
  | { type: 'slide'; side: MotionSide; distance: number }
  | { type: 'scale'; from: number }
  | { type: 'wipe'; side: MotionSide }
  | { type: 'blur'; amount: number }

export interface LayerMotion {
  effect: MotionEffect
  /** Millisecondes. */
  duration: number
  delay: number
  easing: Easing
}

export type MotionDirection = 'in' | 'out'
/** Moments d'un objet : son entrée, le passage au verset suivant, sa sortie. */
export type MotionState = MotionDirection | 'change'
/** Animation simple, ou images clés. */
export type ObjectMotion = LayerMotion | TrackMotion
/** `null` : l'objet apparaît ou disparaît d'un coup. Sans `change`, il ne bouge pas d'un verset à l'autre. */
export interface ElementMotion {
  in: ObjectMotion | null
  out: ObjectMotion | null
  change?: TrackMotion | null
}

/** Passage d'un texte au suivant, sans rejouer l'entrée. */
export interface TextChange {
  type: 'none' | 'fade' | 'slide'
  duration: number
  easing: BezierEasing
}

export interface DesignMotion {
  enabled: boolean
  /** `null` : la transition du thème. */
  change: TextChange | null
}

/** Courbe gardée par l'église. Un thème copie ses valeurs : il ne dépend jamais de cette liste. */
export interface SavedCurve {
  name: string
  easing: BezierEasing
}

export const MAX_MOTION_MS = 5000
export const MAX_MOTION_DELAY_MS = 10000
export const MAX_MOTION_BLUR_PX = 40
export const MAX_MOTION_DISTANCE = 2000
export const MAX_SAVED_CURVES = 30
/** Au-delà, la courbe sort trop du cadre pour rester lisible. */
export const BEZIER_Y_RANGE = [-1, 2] as const

const bezier = (x1: number, y1: number, x2: number, y2: number): BezierEasing => ({ type: 'bezier', x1, y1, x2, y2 })

export const EASE = bezier(0.25, 0.1, 0.25, 1)
export const EASE_OUT = bezier(0, 0, 0.58, 1)

export const EASING_PRESETS: ReadonlyArray<{ id: string; label: string; easing: Easing }> = [
  { id: 'linear', label: 'Linéaire', easing: bezier(0, 0, 1, 1) },
  { id: 'ease-in', label: 'Départ doux', easing: bezier(0.42, 0, 1, 1) },
  { id: 'ease-out', label: 'Arrivée douce', easing: EASE_OUT },
  { id: 'ease-in-out', label: 'Symétrique', easing: bezier(0.42, 0, 0.58, 1) },
  { id: 'back', label: 'Dépassement', easing: bezier(0.34, 1.56, 0.64, 1) },
  { id: 'elastic', label: 'Élastique', easing: { type: 'elastic' } },
  { id: 'bounce', label: 'Rebond', easing: { type: 'bounce' } },
]

export const sameEasing = (a: Easing, b: Easing) =>
  a.type === 'bezier' && b.type === 'bezier' ? a.x1 === b.x1 && a.y1 === b.y1 && a.x2 === b.x2 && a.y2 === b.y2 : a.type === b.type

export const DEFAULT_LAYER_MOTION: Record<MotionDirection, LayerMotion> = {
  in: { effect: { type: 'fade' }, duration: 500, delay: 0, easing: EASE_OUT },
  out: { effect: { type: 'fade' }, duration: 300, delay: 0, easing: EASE_OUT },
}

const DEFAULT_EFFECTS: Record<MotionEffect['type'], MotionEffect> = {
  fade: { type: 'fade' },
  slide: { type: 'slide', side: 'left', distance: 120 },
  scale: { type: 'scale', from: 0.9 },
  wipe: { type: 'wipe', side: 'left' },
  blur: { type: 'blur', amount: 20 },
}

/** Un fondu ou un flou qui rebondit clignoterait. */
export const allowsPhysics = (effect: MotionEffect['type']) => effect !== 'fade' && effect !== 'blur'

/** Change le type en gardant ce qui reste valable. */
export function withEffect(motion: LayerMotion, type: MotionEffect['type']): LayerMotion {
  const effect = { ...DEFAULT_EFFECTS[type] }
  if ('side' in effect && 'side' in motion.effect) effect.side = motion.effect.side
  return { ...motion, effect, easing: motion.easing.type !== 'bezier' && !allowsPhysics(type) ? EASE_OUT : motion.easing }
}

// --- Courbes ----------------------------------------------------------------------------------

const axis = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3

function solveBezier({ x1, y1, x2, y2 }: BezierEasing, x: number): number {
  let low = 0
  let high = 1
  // x(t) croît toujours, car x1 et x2 restent entre 0 et 1.
  for (let step = 0; step < 40; step += 1) {
    const middle = (low + high) / 2
    if (axis(x1, x2, middle) < x) low = middle
    else high = middle
  }
  return axis(y1, y2, (low + high) / 2)
}

function bounce(t: number): number {
  const n = 7.5625
  const d = 2.75
  if (t < 1 / d) return n * t * t
  if (t < 2 / d) return n * (t - 1.5 / d) ** 2 + 0.75
  if (t < 2.5 / d) return n * (t - 2.25 / d) ** 2 + 0.9375
  return n * (t - 2.625 / d) ** 2 + 0.984375
}

const elastic = (t: number) => 2 ** (-10 * t) * Math.sin(((t * 10 - 0.75) * 2 * Math.PI) / 3) + 1

/** Avancement à l'instant `time`, de 0 à 1. En sortie, élastique et rebond se jouent à l'envers : l'élan se voit au départ. */
export function easeAt(easing: Easing, time: number, direction: MotionDirection = 'in'): number {
  if (time <= 0) return 0
  if (time >= 1) return 1
  if (easing.type === 'bezier') return solveBezier(easing, time)
  const run = easing.type === 'elastic' ? elastic : bounce
  return direction === 'in' ? run(time) : 1 - run(1 - time)
}

export const easingCss = (easing: Easing) =>
  easing.type === 'bezier' ? `cubic-bezier(${easing.x1}, ${easing.y1}, ${easing.x2}, ${easing.y2})` : 'linear'

// --- Images clés ------------------------------------------------------------------------------

/** Les noms en « -- » sont lus par le dessin de l'objet : arrondi, couleur du fond, couleur et découpe du texte. */
export type MotionProperty = 'opacity' | 'transform' | 'filter' | 'clipPath' | 'width' | 'height' | '--vc-motion-radius' | '--vc-motion-fill' | '--vc-motion-text' | '--vc-motion-clip'
export type MotionPose = Partial<Record<MotionProperty, string | number>>
export type MotionFrame = MotionPose & { offset?: number; easing?: string }

/** Animation prête pour `element.animate`. */
export interface MotionPlay {
  direction: MotionDirection
  frames: MotionFrame[]
  /** Aspect normal, pour reprendre une animation interrompue. */
  neutral: Required<MotionPose>
  duration: number
  delay: number
  /** Valeur CSS, entre deux images clés. */
  easing: string
}

const SAMPLES = 60
/** Part de la durée pendant laquelle un objet qui rebondit finit d'apparaître. */
const PHYSICS_FADE = 0.35

const SHIFT: Record<MotionSide, [number, number]> = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] }
const round = (value: number) => Number(value.toFixed(4))
const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

/** Place des ombres, contours et lettres qui dépassent du cadre : le volet ne doit pas les couper. */
function overflowOf({ shadow, stroke, text }: CanvasElement): number {
  const reach = (value: CanvasElement['shadow']) => (value ? Math.max(Math.abs(value.x), Math.abs(value.y)) + value.blur * 2 : 0)
  return Math.ceil(Math.max(12, stroke.width + reach(shadow), text ? text.outlineWidth + reach(text.shadow) + text.size / 3 : 0))
}

export const textOverflowOf = (element: CanvasElement) => overflowOf({ ...element, shadow: null, stroke: { ...element.stroke, width: 0 } })

/** L'objet se découvre depuis `side` : c'est le bord opposé qui reste caché. */
export function insetFor(element: CanvasElement, side: MotionSide, hidden: number): string {
  const margin = overflowOf(element)
  const covered = `calc(${round(hidden * 100)}% + ${round(margin * (2 * hidden - 1))}px)`
  const edge = (facing: MotionSide) => (facing === side ? covered : `${-margin}px`)
  return `inset(${edge('bottom')} ${edge('left')} ${edge('top')} ${edge('right')})`
}

/** Le déplacement vient avant la rotation : un objet tourné glisse dans le sens de la page. */
const placed = (element: CanvasElement, x: number, y: number, scale: number) =>
  `translate(${round(x)}px, ${round(y)}px) rotate(${element.rotation}deg) scale(${round(Math.max(0, scale))})`

/** Aspect de l'objet, `progress` allant de 0 (caché) à 1 (en place). */
function poseAt(element: CanvasElement, effect: MotionEffect, progress: number, opacity: number): MotionPose {
  const away = 1 - progress
  if (effect.type === 'wipe') return { clipPath: insetFor(element, effect.side, clamp01(away)) }
  const visible = { opacity: round(element.opacity * clamp01(opacity)) }
  if (effect.type === 'slide') {
    const [x, y] = SHIFT[effect.side]
    return { ...visible, transform: placed(element, x * effect.distance * away, y * effect.distance * away, 1) }
  }
  if (effect.type === 'scale') return { ...visible, transform: placed(element, 0, 0, effect.from + (1 - effect.from) * progress) }
  if (effect.type === 'blur') return { ...visible, filter: `blur(${round(Math.max(0, effect.amount * away))}px)` }
  return visible
}

/** Aspect de l'objet au repos. */
export const motionNeutral = (element: CanvasElement): Required<MotionPose> => ({
  opacity: element.opacity,
  transform: placed(element, 0, 0, 1),
  filter: 'blur(0px)',
  clipPath: insetFor(element, 'left', 0),
  width: `${element.width}px`,
  height: `${element.height}px`,
  '--vc-motion-radius': `${element.radius}px`,
  '--vc-motion-fill': element.fill.type === 'solid' ? hexToRgba(element.fill.color, element.fill.opacity) : 'transparent',
  '--vc-motion-text': element.text && colorTarget(element) === 'text' ? element.text.color : '#ffffff',
  '--vc-motion-clip': `inset(${-textOverflowOf(element)}px)`,
})

/**
 * Le « flou derrière » est un calque à part (`backdrop`) : il suit l'objet, mais ne peut être ni flouté
 * lui-même, ni découpé deux fois. Il s'estompe alors.
 */
export function motionPlay(element: CanvasElement, motion: ObjectMotion, state: MotionState, surface: 'object' | 'backdrop' = 'object', extraDelay = 0): MotionPlay {
  if (isTrackMotion(motion)) return tracksPlay(element, motion, state, surface, extraDelay)
  const direction = state === 'out' ? 'out' : 'in'
  const { type } = motion.effect
  const fades = surface === 'backdrop' && (type === 'blur' || (type === 'wipe' && Boolean(CANVAS_POLYGONS[element.shape])))
  const effect: MotionEffect = fades ? { type: 'fade' } : motion.effect
  const enters = direction === 'in'
  const pose = (progress: number, opacity: number) => poseAt(element, effect, enters ? progress : 1 - progress, opacity)
  const frames =
    motion.easing.type === 'bezier'
      ? [pose(0, enters ? 0 : 1), pose(1, enters ? 1 : 0)]
      : Array.from({ length: SAMPLES + 1 }, (_, index) => {
          const time = index / SAMPLES
          return pose(easeAt(motion.easing, time, direction), (enters ? time : 1 - time) / PHYSICS_FADE)
        })
  return {
    direction,
    frames,
    neutral: motionNeutral(element),
    duration: motion.duration,
    delay: motion.delay + extraDelay,
    easing: easingCss(motion.easing),
  }
}

const ALWAYS = new Set(['offset', 'easing'])
export const animatedBy = (play: MotionPlay) => [...new Set(play.frames.flatMap((frame) => Object.keys(frame)))].filter((name) => !ALWAYS.has(name)) as MotionProperty[]

const NUMBERS = /-?\d*\.?\d+/g

/** Mélange deux valeurs CSS de même forme, nombre par nombre. */
function mixCss(from: string, to: string, progress: number): string {
  const ends = to.match(NUMBERS) ?? []
  if ((from.match(NUMBERS) ?? []).length !== ends.length) return progress < 1 ? from : to
  let index = 0
  return from.replace(NUMBERS, (value) => String(round(Number(value) + (Number(ends[index++]) - Number(value)) * progress)))
}

const RESUME_SAMPLES = 20

/** Reprend depuis l'aspect du moment : une animation interrompue ne saute pas. */
export function resumePlay(play: MotionPlay, current: MotionPose, animated: MotionProperty[]): MotionPlay {
  const lastOf = (name: MotionProperty) => [...play.frames].reverse().find((frame) => frame[name] !== undefined)?.[name] ?? play.neutral[name]
  const names = [...new Set([...animated, ...animatedBy(play)])]
  const firstOf = (name: MotionProperty) => (animated.includes(name) ? current[name] || undefined : undefined) ?? play.neutral[name]
  const pick = (own: MotionProperty[], value: (name: MotionProperty) => string | number): MotionPose => Object.fromEntries(own.map((name) => [name, value(name)]))
  // Le navigateur ne sait pas passer d'une variable CSS à une autre : on calcule les étapes.
  const variables = names.filter((name) => name.startsWith('--'))
  const direct = names.filter((name) => !name.startsWith('--'))
  const steps = variables.length === 0 ? [] : Array.from({ length: RESUME_SAMPLES + 1 }, (_, index) => index / RESUME_SAMPLES)
  const single = steps.length === 0
  return {
    ...play,
    frames: [
      { ...(single ? {} : { offset: 0 }), ...pick(direct, firstOf) },
      ...steps.map((offset) => ({ offset, ...pick(variables, (name) => mixCss(String(firstOf(name)), String(lastOf(name)), offset)) })),
      { ...(single ? {} : { offset: 1 }), ...pick(direct, lastOf) },
    ],
    delay: 0,
    easing: play.frames.length > 2 ? easingCss(EASE_OUT) : play.easing,
  }
}

const TEXT_SLIDE_PX = 24
const TEXT_NEUTRAL = { opacity: 1, transform: 'translate(0px, 0px)', filter: 'blur(0px)', clipPath: 'inset(0px)', width: 'auto', height: 'auto', '--vc-motion-radius': '0px', '--vc-motion-fill': 'transparent', '--vc-motion-text': '#ffffff', '--vc-motion-clip': 'none' } satisfies Required<MotionPose>

/** Un texte remplace l'autre : l'ancien s'efface sur place, le nouveau peut monter. */
export function textChangePlay(change: TextChange, direction: MotionDirection): MotionPlay | null {
  if (change.type === 'none' || change.duration <= 0) return null
  const rises = change.type === 'slide' && direction === 'in'
  const hidden: MotionPose = { opacity: 0, ...(rises ? { transform: `translate(0px, ${TEXT_SLIDE_PX}px)` } : {}) }
  const visible: MotionPose = { opacity: 1, ...(rises ? { transform: TEXT_NEUTRAL.transform } : {}) }
  return {
    direction,
    frames: direction === 'in' ? [hidden, visible] : [visible, hidden],
    neutral: TEXT_NEUTRAL,
    duration: change.duration,
    delay: 0,
    easing: easingCss(change.easing),
  }
}

// --- Réglages d'un dessin ---------------------------------------------------------------------

export const isMotionEnabled = (design: CanvasDesign | null | undefined, profile: MotionProfileId | undefined): boolean =>
  Boolean(profile && design?.motion?.[profile]?.enabled)

export const motionOf = (element: CanvasElement, profile: MotionProfileId, state: MotionState): ObjectMotion | null => element.motion?.[profile]?.[state] ?? null

export const motionEnd = (motion: ObjectMotion | null) => (!motion ? 0 : isTrackMotion(motion) ? tracksEnd(motion.tracks) : motion.delay + motion.duration)

export function withMotion(element: CanvasElement, profile: MotionProfileId, state: MotionState, motion: ObjectMotion | null): CanvasElement {
  const current = element.motion?.[profile] ?? { in: null, out: null }
  return { ...element, motion: { ...element.motion, [profile]: { ...current, [state]: motion } } }
}

export const withDesignMotion = (design: CanvasDesign, profile: MotionProfileId, patch: Partial<DesignMotion>): CanvasDesign => ({
  ...design,
  motion: { ...design.motion, [profile]: { enabled: false, change: null, ...design.motion?.[profile], ...patch } },
})

/** Retire l'animation d'un moment, ou de tous. */
export function clearMotion(element: CanvasElement, profile: MotionProfileId, state?: MotionState): CanvasElement {
  const { [profile]: own, ...others } = element.motion ?? {}
  const kept = own && state ? { ...own, [state]: null } : null
  const motion = kept && (kept.in || kept.out || kept.change) ? { ...others, [profile]: kept } : others
  return { ...element, motion: Object.keys(motion).length > 0 ? motion : undefined }
}

export const hasMotion = (element: CanvasElement, profile: MotionProfileId) => Boolean(element.motion?.[profile]?.in || element.motion?.[profile]?.out || element.motion?.[profile]?.change)

/** Temps que met tout ce qui est affiché à sortir. */
export function leaveMs(design: CanvasDesign, profile: MotionProfileId, state: Pick<DisplayState, 'mode' | 'verses' | 'layout'>, values: CanvasValues): number {
  if (!isMotionEnabled(design, profile)) return 0
  return Math.max(0, ...design.elements.filter((element) => isElementShown(element, state, values, design.longFrom)).map((element) => motionEnd(motionOf(element, profile, 'out'))))
}

/** Reprend les réglages d'un profil dans l'autre, pour tous les onglets. */
export function copyMotionProfile(design: CanvasDesign, from: MotionProfileId, to: MotionProfileId): CanvasDesign {
  return {
    ...design,
    motion: { ...design.motion, [to]: structuredClone(design.motion?.[from] ?? { enabled: false, change: null }) },
    elements: design.elements.map((element) => ({ ...element, motion: { ...element.motion, [to]: structuredClone(element.motion?.[from] ?? { in: null, out: null }) } })),
  }
}

/** Donne aux objets de même nom, dans les autres onglets de contenu, l'animation de ceux-ci. */
export function spreadMotion(design: CanvasDesign, sources: CanvasElement[], profile: MotionProfileId): CanvasDesign {
  const byName = new Map(sources.map((element) => [element.name, element.motion?.[profile] ?? { in: null, out: null }]))
  return {
    ...design,
    elements: design.elements.map((element) => {
      const motion = element.layout === 'empty' ? undefined : byName.get(element.name)
      return motion ? { ...element, motion: { ...element.motion, [profile]: structuredClone(motion) } } : element
    }),
  }
}

export type MotionOrder = 'together' | 'sequence' | 'stagger'
const STAGGER_MS = 100

/** Délais d'un groupe d'objets, dans l'ordre reçu. Un objet sans animation n'y prend pas de place. */
export function orderMotions(elements: CanvasElement[], profile: MotionProfileId, direction: MotionState, order: MotionOrder): CanvasElement[] {
  let at = 0
  return elements.map((element) => {
    const motion = motionOf(element, profile, direction)
    if (!motion) return element
    const delay = Math.min(at, MAX_MOTION_DELAY_MS)
    const start = isTrackMotion(motion) ? tracksStart(motion.tracks) : motion.delay
    at += order === 'sequence' ? motionEnd(motion) - start : order === 'stagger' ? STAGGER_MS : 0
    return withMotion(element, profile, direction, isTrackMotion(motion) ? shiftTracks(motion, delay - start) : { ...motion, delay })
  })
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

type Profiles<Value> = Partial<Record<MotionProfileId, Value>> | null | undefined

/** Profil par profil : le brouillon garde ce qu'il a changé, et reprend le reste du thème enregistré. */
function mergeProfiles<Value>(own: Profiles<Value>, old: Profiles<Value>, saved: Profiles<Value>): Profiles<Value> {
  const merged = { ...own }
  for (const { id } of MOTION_PROFILES) {
    if (!same(own?.[id], old?.[id])) continue
    if (saved?.[id]) merged[id] = saved[id]
    else delete merged[id]
  }
  return Object.keys(merged).length > 0 ? merged : undefined
}

/**
 * Un thème vient d'être enregistré depuis une autre sortie : ce brouillon reprend les profils qu'il n'avait
 * pas touchés. Sans cela, l'enregistrer à son tour effacerait les réglages de l'autre profil.
 */
export function rebaseMotion(draft: CanvasDesign, before: CanvasDesign, saved: CanvasDesign): CanvasDesign {
  const byId = (design: CanvasDesign) => new Map(design.elements.map((element) => [element.id, element]))
  const old = byId(before)
  const next = byId(saved)
  return {
    ...draft,
    motion: mergeProfiles(draft.motion, before.motion, saved.motion),
    elements: draft.elements.map((element) => {
      const kept = next.get(element.id)
      return kept ? { ...element, motion: mergeProfiles(element.motion, old.get(element.id)?.motion, kept.motion) } : element
    }),
  }
}
