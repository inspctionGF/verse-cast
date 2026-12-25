import { CANVAS_HEIGHT, CANVAS_WIDTH, type CanvasElement } from './canvas.js'

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** Poignée saisie : -1, 0 ou 1 sur chaque axe. (1, 1) est le coin bas droit. */
export interface CanvasHandle {
  x: -1 | 0 | 1
  y: -1 | 0 | 1
}

export interface CanvasGuide {
  axis: 'x' | 'y'
  at: number
}

const MIN_SIZE = 8
/** Marge de sécurité proposée au magnétisme : 5 % de l'image. */
export const SAFE_X = CANVAS_WIDTH * 0.05
export const SAFE_Y = CANVAS_HEIGHT * 0.05

/** Rectangle droit qui contient l'objet, rotation comprise. */
export function elementBounds({ x, y, width, height, rotation }: Box & { rotation: number }): Box {
  if (!rotation) return { x, y, width, height }
  const angle = (rotation * Math.PI) / 180
  const cos = Math.abs(Math.cos(angle))
  const sin = Math.abs(Math.sin(angle))
  const outer = { width: width * cos + height * sin, height: width * sin + height * cos }
  return { x: x + (width - outer.width) / 2, y: y + (height - outer.height) / 2, ...outer }
}

export function boundsOf(boxes: Box[]): Box | null {
  if (boxes.length === 0) return null
  const x = Math.min(...boxes.map((box) => box.x))
  const y = Math.min(...boxes.map((box) => box.y))
  return {
    x,
    y,
    width: Math.max(...boxes.map((box) => box.x + box.width)) - x,
    height: Math.max(...boxes.map((box) => box.y + box.height)) - y,
  }
}

const lines = (start: number, size: number) => [start, start + size / 2, start + size]

/** Repères d'alignement : bords, centre et marges de la page, puis bords et centres des autres objets. */
export function snapTargets(others: Box[]): { x: number[]; y: number[] } {
  return {
    x: [...lines(0, CANVAS_WIDTH), SAFE_X, CANVAS_WIDTH - SAFE_X, ...others.flatMap((box) => lines(box.x, box.width))],
    y: [...lines(0, CANVAS_HEIGHT), SAFE_Y, CANVAS_HEIGHT - SAFE_Y, ...others.flatMap((box) => lines(box.y, box.height))],
  }
}

/** Décalage qui amène le plus proche des points sur un repère, ou null s'il n'y en a pas à portée. */
function nearest(points: number[], targets: number[], reach: number): { shift: number; at: number } | null {
  let best: { shift: number; at: number } | null = null
  for (const point of points) {
    for (const at of targets) {
      const shift = at - point
      if (Math.abs(shift) <= reach && (!best || Math.abs(shift) < Math.abs(best.shift))) best = { shift, at }
    }
  }
  return best
}

export function snapMove(box: Box, targets: { x: number[]; y: number[] }, reach: number): { dx: number; dy: number; guides: CanvasGuide[] } {
  const x = nearest(lines(box.x, box.width), targets.x, reach)
  const y = nearest(lines(box.y, box.height), targets.y, reach)
  return {
    dx: x?.shift ?? 0,
    dy: y?.shift ?? 0,
    guides: [...(x ? [{ axis: 'x' as const, at: x.at }] : []), ...(y ? [{ axis: 'y' as const, at: y.at }] : [])],
  }
}

interface ResizeOptions {
  keepRatio?: boolean
  fromCenter?: boolean
  targets?: { x: number[]; y: number[] }
  reach?: number
}

/** Redimensionne un objet, même tourné : le bord opposé à la poignée ne bouge pas. */
export function resizeElement(
  start: Box & { rotation: number },
  handle: CanvasHandle,
  delta: { x: number; y: number },
  { keepRatio = false, fromCenter = false, targets, reach = 0 }: ResizeOptions = {},
): Box & { guides: CanvasGuide[] } {
  const guides: CanvasGuide[] = []
  const pull = { ...delta }
  // Le magnétisme n'a de sens que pour des bords droits, et il fausserait un rapport imposé.
  if (targets && !start.rotation && !keepRatio) {
    for (const axis of ['x', 'y'] as const) {
      if (handle[axis] === 0) continue
      const size = axis === 'x' ? start.width : start.height
      const edge = start[axis] + (handle[axis] === 1 ? size : 0) + delta[axis]
      const snap = nearest([edge], targets[axis], reach)
      if (!snap) continue
      pull[axis] += snap.shift
      guides.push({ axis, at: snap.at })
    }
  }

  const angle = (start.rotation * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const local = { x: pull.x * cos + pull.y * sin, y: -pull.x * sin + pull.y * cos }
  const both = fromCenter ? 2 : 1
  let width = Math.max(MIN_SIZE, start.width + local.x * handle.x * both)
  let height = Math.max(MIN_SIZE, start.height + local.y * handle.y * both)
  if (keepRatio) {
    const byWidth = width / start.width
    const byHeight = height / start.height
    const scale = handle.x === 0 ? byHeight : handle.y === 0 ? byWidth : Math.max(byWidth, byHeight)
    width = Math.max(MIN_SIZE, start.width * scale)
    height = Math.max(MIN_SIZE, start.height * scale)
  }

  const grow = fromCenter ? { x: 0, y: 0 } : { x: ((width - start.width) * handle.x) / 2, y: ((height - start.height) * handle.y) / 2 }
  const center = {
    x: start.x + start.width / 2 + grow.x * cos - grow.y * sin,
    y: start.y + start.height / 2 + grow.x * sin + grow.y * cos,
  }
  return { x: center.x - width / 2, y: center.y - height / 2, width, height, guides }
}

export type CanvasAlignment = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom'

type Placed = Pick<CanvasElement, 'id' | 'x' | 'y' | 'width' | 'height' | 'rotation'>
type Positions = Record<string, { x: number; y: number }>

/** Aligne sur la page un objet seul, ou plusieurs objets entre eux. */
export function alignElements(elements: Placed[], to: CanvasAlignment): Positions {
  const boxes = elements.map(elementBounds)
  const frame = elements.length > 1 ? boundsOf(boxes)! : { x: 0, y: 0, width: CANVAS_WIDTH, height: CANVAS_HEIGHT }
  return Object.fromEntries(
    elements.map((element, index) => {
      const box = boxes[index]!
      const dx = { left: frame.x - box.x, center: frame.x + (frame.width - box.width) / 2 - box.x, right: frame.x + frame.width - box.width - box.x }[to as 'left'] ?? 0
      const dy = { top: frame.y - box.y, middle: frame.y + (frame.height - box.height) / 2 - box.y, bottom: frame.y + frame.height - box.height - box.y }[to as 'top'] ?? 0
      return [element.id, { x: element.x + dx, y: element.y + dy }]
    }),
  )
}

/** Écarts égaux entre trois objets ou plus ; les deux extrêmes restent en place. */
export function distributeElements(elements: Placed[], axis: 'x' | 'y'): Positions {
  const size = axis === 'x' ? 'width' : 'height'
  const sorted = elements.map((element) => ({ element, box: elementBounds(element) })).sort((a, b) => a.box[axis] - b.box[axis])
  const frame = boundsOf(sorted.map((item) => item.box))
  if (!frame || sorted.length < 3) return {}
  const gap = (frame[size] - sorted.reduce((sum, item) => sum + item.box[size], 0)) / (sorted.length - 1)
  let cursor = frame[axis]
  const result: Positions = {}
  for (const { element, box } of sorted) {
    result[element.id] = { x: element.x, y: element.y, [axis]: element[axis] + cursor - box[axis] }
    cursor += box[size] + gap
  }
  return result
}

/** Déplace des calques d'un cran ou jusqu'au bout, en gardant leur ordre entre eux. */
export function reorderElements(elements: CanvasElement[], ids: string[], to: 'front' | 'back' | 'forward' | 'backward'): CanvasElement[] {
  const moved = elements.filter((element) => ids.includes(element.id))
  const rest = elements.filter((element) => !ids.includes(element.id))
  if (to === 'front') return [...rest, ...moved]
  if (to === 'back') return [...moved, ...rest]
  const next = [...elements]
  const order = to === 'forward' ? [...next.keys()].reverse() : [...next.keys()]
  const step = to === 'forward' ? 1 : -1
  for (const index of order) {
    const neighbour = next[index + step]
    if (!ids.includes(next[index]!.id) || !neighbour || ids.includes(neighbour.id)) continue
    ;[next[index], next[index + step]] = [neighbour, next[index]!]
  }
  return next
}
