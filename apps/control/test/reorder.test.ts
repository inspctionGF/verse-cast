import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeRoom, reordered, targetIndex, type Box } from '../src/lib/reorder'

const column = (heights: number[], gap = 0): Box[] =>
  heights.map((height, index) => ({ x: 4, y: heights.slice(0, index).reduce((sum, item) => sum + item + gap, 10), width: 200, height }))

/** Où chaque rangée se trouve une fois la liste redessinée dans le nouvel ordre. */
const after = (heights: number[], gap: number, from: number, to: number) => {
  const order = reordered(heights.map((_height, index) => index), from, to)
  const boxes = column(order.map((index) => heights[index]!), gap)
  return heights.map((_height, index) => boxes[order.indexOf(index)]!.y)
}

test('les voisins et le cadre annoncent exactement la liste finale', () => {
  const heights = [30, 60, 40, 30]
  for (const gap of [0, 6]) {
    const boxes = column(heights, gap)
    for (const from of [0, 1, 2, 3]) {
      for (const to of [0, 1, 2, 3]) {
        const { shifts, slot } = makeRoom(boxes, from, to, 'list')
        const shown = boxes.map((box, index) => (index === from ? slot.y : box.y + shifts[index]!.y))
        assert.deepEqual(shown, after(heights, gap, from, to), `${from} vers ${to}, écart ${gap}`)
      }
    }
  }
})

test('la place visée suit le milieu de l’élément, jusqu’aux deux bouts', () => {
  const boxes = column([30, 30, 30])
  const at = (y: number) => targetIndex(boxes, 0, { ...boxes[0]!, y }, 'list')
  assert.deepEqual([at(-50), at(10), at(38), at(42), at(500)], [0, 0, 0, 1, 2])
})

test('sur plusieurs colonnes, chaque carte prend la case de sa voisine', () => {
  const boxes = [0, 1, 2, 3, 4].map((index) => ({ x: (index % 2) * 110, y: Math.floor(index / 2) * 50, width: 100, height: 40 }))
  assert.equal(targetIndex(boxes, 4, { ...boxes[4]!, x: 100, y: 4 }, 'grid'), 1)
  const { shifts, slot } = makeRoom(boxes, 4, 1, 'grid')
  assert.deepEqual(slot, boxes[1])
  assert.deepEqual(shifts.map(({ x, y }) => [x, y]), [[0, 0], [-110, 50], [110, 0], [-110, 50], [0, 0]])
})
