export type Side = 'top' | 'right' | 'bottom' | 'left'

export interface Size {
  width: number
  height: number
}

export interface Box extends Size {
  left: number
  top: number
}

const GAP = 12
const MARGIN = 12
const SIDES: readonly Side[] = ['right', 'bottom', 'left', 'top']

const clamp = (value: number, max: number) => Math.round(Math.max(MARGIN, Math.min(value, max - MARGIN)))

/** Place la bulle du côté demandé, sinon du premier côté libre, sinon du côté où elle cache le moins la cible. */
export function placeCard(target: Box | null, card: Size, viewport: Size, preferred: Side): { left: number; top: number } {
  const maxLeft = viewport.width - card.width
  const maxTop = viewport.height - card.height
  if (!target) return { left: clamp(maxLeft / 2, maxLeft), top: clamp(maxTop / 2, maxTop) }

  const right = target.left + target.width
  const bottom = target.top + target.height
  const centerLeft = target.left + (target.width - card.width) / 2
  const centerTop = target.top + (target.height - card.height) / 2
  const room: Record<Side, number> = {
    top: target.top - card.height,
    right: maxLeft - right,
    bottom: maxTop - bottom,
    left: target.left - card.width,
  }
  const side =
    [preferred, ...SIDES].find((candidate) => room[candidate] >= GAP + MARGIN) ??
    SIDES.reduce((best, candidate) => (room[candidate] > room[best] ? candidate : best))
  const position = {
    top: { left: centerLeft, top: target.top - card.height - GAP },
    right: { left: right + GAP, top: centerTop },
    bottom: { left: centerLeft, top: bottom + GAP },
    left: { left: target.left - card.width - GAP, top: centerTop },
  }
  const { left, top } = position[side]
  return { left: clamp(left, maxLeft), top: clamp(top, maxTop) }
}
