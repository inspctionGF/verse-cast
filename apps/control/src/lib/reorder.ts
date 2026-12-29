/** Géométrie d'une liste que l'on réordonne. Aucun accès à la page : tout se teste. */

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** `list` : une colonne, hauteurs libres ; `grid` : des cases égales sur plusieurs colonnes. */
export type Arrangement = 'list' | 'grid'

const middle = ({ x, y, width, height }: Box) => ({ x: x + width / 2, y: y + height / 2 })

/** Place visée par l'élément `from` quand il se trouve en `at`. Mesurée sur la liste au repos : elle ne tremble pas. */
export function targetIndex(boxes: Box[], from: number, at: Box, arrangement: Arrangement): number {
  const center = middle(at)
  if (arrangement === 'list') return boxes.filter((box, index) => index !== from && middle(box).y < center.y).length
  const distance = (box: Box) => Math.hypot(middle(box).x - center.x, middle(box).y - center.y)
  return boxes.reduce((best, box, index) => (distance(box) < distance(boxes[best]!) ? index : best), from)
}

/** Décalage de chaque voisin, et place qui se libère. */
export function makeRoom(boxes: Box[], from: number, to: number, arrangement: Arrangement): { shifts: Array<{ x: number; y: number }>; slot: Box } {
  const moved = boxes[from]!
  const still = { x: 0, y: 0 }
  const down = to > from
  const passed = (index: number) => (down ? index > from && index <= to : index >= to && index < from)
  if (arrangement === 'grid') {
    const shifts = boxes.map((box, index) => {
      if (!passed(index)) return still
      const next = boxes[index + (down ? -1 : 1)]!
      return { x: next.x - box.x, y: next.y - box.y }
    })
    return { shifts, slot: boxes[to]! }
  }
  // Ce que l'élément laisse en partant, marge comprise.
  const room = to === from ? 0 : down ? boxes[from + 1]!.y - moved.y : moved.y + moved.height - boxes[from - 1]!.y - boxes[from - 1]!.height
  const target = boxes[to]!
  return {
    shifts: boxes.map((_box, index) => (passed(index) ? { x: 0, y: down ? -room : room } : still)),
    slot: { ...moved, y: down ? target.y + target.height - moved.height : target.y },
  }
}

export function reordered<Item>(items: Item[], from: number, to: number): Item[] {
  const next = [...items]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}
