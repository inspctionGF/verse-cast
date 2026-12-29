import { matchElements } from './canvas-layouts.js'
import { EASE, isMotionEnabled, motionOf, type ObjectMotion, type MotionDirection, type MotionProfileId, type TextChange } from './canvas-motion.js'
import type { CanvasDesign, CanvasElement } from './canvas.js'
import type { DisplayState, ThemeConfig } from './types.js'

/**
 * Quand une animation se joue. `in` : premier contenu après un écran vide ; `change` : le texte change, rien
 * d'autre ; `swap` : versets et chants ont chacun leur dessin ; `out` : l'écran se vide.
 */
export type MotionPhase = 'none' | 'in' | 'change' | 'swap' | 'out'

export interface MotionMoment {
  mode: DisplayState['mode']
  /** Contenu à l'antenne ; vide sans contenu. */
  key: string
  /** Dessin employé : celui des versets ou celui des chants. */
  source: string
}

/** Identité d'un contenu : tant qu'elle ne change pas, rien ne bouge. */
export const contentKeyOf = (verses: DisplayState['verses']): string =>
  verses.map((verse) => `${verse.translationCode}-${verse.reference}${verse.song ? `-${verse.song.screen ?? verse.song.slide}-${verse.text}` : verse.card ? `-${verse.text}` : ''}`).join('|')

export const sameMoment = (a: MotionMoment, b: MotionMoment) => a.mode === b.mode && a.key === b.key

export function motionPhase(before: MotionMoment, after: MotionMoment, cut: boolean): MotionPhase {
  // L'écran noir n'attend jamais, dans un sens comme dans l'autre.
  if (cut || before.mode === 'black' || after.mode === 'black') return 'none'
  const had = before.mode === 'verse' && before.key !== ''
  const has = after.mode === 'verse' && after.key !== ''
  if (!had && !has) return 'none'
  if (!had) return 'in'
  if (!has) return 'out'
  if (before.key === after.key) return 'none'
  return before.source === after.source ? 'change' : 'swap'
}

export interface MotionLayer<Frame> {
  /** Clé stable : un objet identique d'un contenu à l'autre garde la sienne, donc sa vidéo et sa place. */
  key: string
  source: string
  element: CanvasElement
  frame: Frame
}

/** Avec `change`, un objet propre à un arrangement suit la transition du texte, et non son animation. */
export interface MotionPass {
  run: number
  phase: MotionPhase
}

export interface MotionLayers<Frame> {
  run: number
  /** Objets du contenu en cours, dans l'ordre des calques. */
  current: MotionLayer<Frame>[]
  /** Objets qui finissent de partir. */
  leaving: Array<MotionLayer<Frame> & MotionPass>
  /** Objets restés en place pendant le dernier changement de texte, et qui peuvent y réagir. */
  changed: Set<string>
  /** Passage qui a amené chaque objet, par clé. Absent : il était déjà là. */
  arrived: Map<string, MotionPass>
}

export const motionLayer = <Frame>(source: string, element: CanvasElement, frame: Frame): MotionLayer<Frame> => ({ key: `${source}:${element.id}`, source, element, frame })

const idOf = ({ source, element }: MotionLayer<unknown>) => `${source}:${element.id}`

/** Donne aux objets affichés leur clé, en suivant ceux qui étaient déjà là. */
export function keepKeys<Frame>({ current, leaving }: Pick<MotionLayers<Frame>, 'current' | 'leaving'>, after: MotionLayer<Frame>[]): MotionLayer<Frame>[] {
  const next = new Set(after.map(idOf))
  const known = [...current, ...leaving.filter((layer) => !current.some((item) => item.key === layer.key))]
  const keys = new Map(known.map((layer) => [idOf(layer), layer.key]))
  const twins = matchElements(
    known.filter((layer) => !next.has(idOf(layer))).map((layer) => ({ ...layer.element, id: layer.key })),
    after.filter((layer) => !keys.has(idOf(layer))).map((layer) => ({ ...layer.element, id: idOf(layer) })),
  )
  const twinKeys = new Map([...twins].map(([key, element]) => [element.id, key]))
  const taken = new Set<string>()
  return after.map((layer) => {
    const kept = keys.get(idOf(layer)) ?? twinKeys.get(idOf(layer))
    let key = kept ?? idOf(layer)
    while (taken.has(key) || (!kept && known.some((item) => item.key === key))) key += '#'
    taken.add(key)
    return { ...layer, key }
  })
}

/**
 * Passe d'un contenu à l'autre. Une entrée en cours continue pendant un changement de texte ;
 * un objet rappelé pendant sa sortie revient.
 */
export function advanceLayers<Frame>(state: MotionLayers<Frame>, after: MotionLayer<Frame>[], phase: MotionPhase): MotionLayers<Frame> {
  const run = state.run + 1
  const current = keepKeys(state, after)
  if (phase === 'none') return { run, current, leaving: [], changed: new Set(), arrived: new Map() }
  const pass: MotionPass = { run, phase }
  const before = new Set(state.current.map((layer) => layer.key))
  const now = new Set(current.map((layer) => layer.key))
  const arrived = new Map<string, MotionPass>()
  for (const { key } of current) {
    const earlier = before.has(key) ? state.arrived.get(key) : pass
    if (earlier) arrived.set(key, earlier)
  }
  return {
    run,
    current,
    // Une entrée encore en cours l'emporte.
    changed: new Set(phase === 'change' ? [...now].filter((key) => before.has(key) && !arrived.has(key)) : []),
    leaving: [...state.leaving.filter((layer) => !now.has(layer.key)), ...state.current.filter((layer) => !now.has(layer.key)).map((layer) => ({ ...layer, ...pass }))],
    arrived,
  }
}

/** Animation d'un objet pour ce passage ; `null` : il change d'un coup. */
export function passMotion(element: CanvasElement, design: CanvasDesign, theme: Pick<ThemeConfig, 'transitionMs' | 'transitionType'>, profile: MotionProfileId, phase: MotionPhase, direction: MotionDirection): ObjectMotion | null {
  const enabled = isMotionEnabled(design, profile)
  // Versets et chants peuvent ne pas être animés tous les deux : l'autre dessin fond, comme avant.
  if (phase === 'change' || (phase === 'swap' && !enabled)) {
    const { type, duration, easing } = textChangeOf(design, theme, profile)
    return type === 'none' ? null : { effect: { type: 'fade' }, duration, delay: 0, easing }
  }
  return enabled ? motionOf(element, profile, direction) : null
}

export const textChangeOf = (design: CanvasDesign, theme: Pick<ThemeConfig, 'transitionMs' | 'transitionType'>, profile: MotionProfileId): TextChange =>
  (isMotionEnabled(design, profile) ? design.motion?.[profile]?.change : null) ?? { type: theme.transitionType ?? 'fade', duration: theme.transitionMs, easing: EASE }

/** Versets et chants partagent la même scène animée : chaque objet part et arrive de lui-même, sans fondu de toute l'image. */
export function joinsMotion(theme: ThemeConfig, profile: MotionProfileId | undefined): boolean {
  const designs = [theme.canvas, (theme.song ?? theme).canvas]
  return designs.every(Boolean) && designs.some((design) => isMotionEnabled(design, profile))
}
