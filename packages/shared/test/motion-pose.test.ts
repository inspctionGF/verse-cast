import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clearMotion, removeKeys, createCanvasElement, DEFAULT_LAYER_MOTION, isTrackMotion, moveInstant, poseElement, setValueAt, withMotion, writePose, type CanvasElement, type MotionInstant, type MotionState, type TrackProperty } from '@verse-cast/shared'

const box = createCanvasElement({ id: 'a', x: 100, y: 50, width: 650, height: 200, fill: { type: 'solid', color: '#112233', opacity: 1 } })
const at = (time: number, state: MotionState = 'in'): MotionInstant => ({ state, time })
const edit = (element: CanvasElement, instant: MotionInstant, change: Partial<CanvasElement>) => writePose(element, 'screen', instant, { ...poseElement(element, 'screen', instant), ...change })
const keys = (element: CanvasElement, property: TrackProperty, state: MotionState = 'in') => {
  const motion = element.motion?.screen?.[state]
  return motion && isTrackMotion(motion) ? motion.tracks[property]?.map(({ time, value }) => [time, value]) : undefined
}

test('l’exemple de la largeur se règle en posant la tête de lecture', () => {
  let element = edit(box, at(0), { width: 0 })
  assert.deepEqual(keys(element, 'width'), [[0, 0], [500, null]])
  element = edit(element, at(400), { width: 800 })
  assert.deepEqual(keys(element, 'width'), [[0, 0], [400, 800], [500, null]])
  assert.equal(element.width, 650)
  assert.deepEqual([0, 400, 500].map((time) => poseElement(element, 'screen', at(time)).width), [0, 800, 650])
})

test('régler deux fois le même instant change l’image clé au lieu d’en ajouter une', () => {
  const element = edit(edit(box, at(0), { x: -200 }), at(0), { x: -300 })
  assert.deepEqual(keys(element, 'x'), [[0, -400], [500, null]])
  assert.equal(poseElement(element, 'screen', at(0)).x, -300)
})

test('poser une valeur après la fin prolonge l’animation, sans toucher à ce qui précède', () => {
  // Dans l'ordre où on y pense : 0, puis 800 à 400 ms, puis 650 à 700 ms.
  let element = setValueAt({ ...box, width: 500 }, 'screen', at(0), 'width', 0)
  element = setValueAt(element, 'screen', at(500), 'width', 800)
  element = setValueAt(element, 'screen', at(700), 'width', 650)
  assert.deepEqual([keys(element, 'width'), element.width], [[[0, 0], [500, 800], [700, null]], 650])
})

test('déplacer la fin ne déplace pas le début', () => {
  const placed = (element: CanvasElement) => [0, 500, 700].map((time) => poseElement(element, 'screen', at(time)).x)
  const start = edit(box, at(0), { x: -200 })
  assert.deepEqual(placed(edit(start, at(500), { x: 300 })), [-200, 300, 300])
  assert.deepEqual(placed(edit(start, at(700), { x: 300 })), [-200, 100, 300])
})

test('échelle, volet et flou se règlent aussi sur la fin : l’objet y revient juste après', () => {
  assert.deepEqual(keys(setValueAt(box, 'screen', at(500), 'scale', 1.2), 'scale'), [[500, 1.2], [700, null]])
  const zoomed = setValueAt(box, 'screen', at(0), 'scale', 0.5)
  assert.deepEqual(keys(setValueAt(zoomed, 'screen', at(500), 'scale', 1.2), 'scale'), [[0, 0.5], [500, 1.2], [700, null]])
  assert.equal(setValueAt(box, 'screen', at(0, 'out'), 'scale', 2), box)
})

test('supprimer une animation, ou un seul instant', () => {
  const both = edit(edit(box, at(0), { width: 0, x: 0 }), at(300, 'out'), { opacity: 0 })
  assert.equal(clearMotion(both, 'screen', 'in').motion!.screen!.in, null)
  assert.ok(clearMotion(both, 'screen', 'in').motion!.screen!.out)
  assert.equal(clearMotion(both, 'screen').motion, undefined)
  assert.equal(clearMotion(clearMotion(both, 'screen', 'in'), 'screen', 'out').motion, undefined)
  const three = edit(both, at(200), { width: 300 })
  assert.deepEqual(keys(removeKeys(three, 'screen', at(200), 'width'), 'width'), [[0, 0], [500, null]])
  // Une image clé seule n'anime rien : la piste part, puis l'animation.
  const emptied = removeKeys(both, 'screen', at(0))
  assert.equal(emptied.motion!.screen!.in, null)
  assert.ok(emptied.motion!.screen!.out)
})

test('au repos, c’est l’objet lui-même qui change', () => {
  const element = edit(edit(box, at(0), { width: 0 }), at(500), { width: 900, x: 10 })
  assert.deepEqual([element.width, element.x, keys(element, 'width')], [900, 10, [[0, 0], [500, null]]])
  assert.equal(edit(box, at(0, 'out'), { opacity: 0.5 }).opacity, 0.5)
})

test('sortie et verset suivant partent du repos', () => {
  assert.deepEqual(keys(edit(box, at(300, 'out'), { opacity: 0 }), 'opacity', 'out'), [[0, null], [300, 0]])
  assert.deepEqual(keys(edit(box, at(200, 'change'), { rotation: 5 }), 'rotation', 'change'), [[0, null], [200, 5], [500, null]])
  const longer = edit(edit(box, at(300, 'out'), { opacity: 0.5 }), at(600, 'out'), { opacity: 0 })
  assert.deepEqual(keys(longer, 'opacity', 'out'), [[0, null], [300, 0.5], [600, 0]])
})

test('la couleur s’anime, un nom ou une ombre va dans l’objet', () => {
  const element = edit(box, at(0), { name: 'Titre', fill: { type: 'solid', color: '#ff0000', opacity: 0.4 } })
  assert.deepEqual(keys(element, 'color'), [[0, '#ff0000'], [500, null]])
  assert.deepEqual([element.name, element.fill], ['Titre', { type: 'solid', color: '#112233', opacity: 0.4 }])
  assert.deepEqual(edit(box, at(0), { fill: { type: 'none' } }).fill, { type: 'none' })
})

test('une animation simple est traduite dès le premier réglage, volet compris', () => {
  const faded = withMotion(box, 'screen', 'in', DEFAULT_LAYER_MOTION.in)
  assert.deepEqual(keys(edit(faded, at(0), { width: 100 }), 'opacity'), [[0, 0], [500, null]])
  const wiped = withMotion(box, 'screen', 'in', { ...DEFAULT_LAYER_MOTION.in, effect: { type: 'wipe', side: 'left' } })
  const edited = setValueAt(wiped, 'screen', at(0), 'width', 5)
  assert.deepEqual([keys(edited, 'reveal'), keys(edited, 'width')], [[[0, 0], [500, null]], [[0, 5], [500, null]]])
})

test('déplacer un instant déplace ses images clés ensemble', () => {
  const element = edit(edit(box, at(0), { width: 0, x: 0 }), at(200), { width: 300, x: 40 })
  const motion = moveInstant(element, 'in', element.motion!.screen!.in as never, 200, 250)
  assert.deepEqual([motion.tracks.width![1]!.time, motion.tracks.x![1]!.time], [250, 250])
})
