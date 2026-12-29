import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  addKey, createCanvasElement, createCanvasText, createTrack, EASE_OUT, easingCss, EASING_PRESETS, linkKeys, motionEnd, motionPlay, orderMotions, resumePlay, shiftTracks, tracksFromMotion, trackValueAt, withMotion,
  advanceLayers, motionLayer, animatedBy, DEFAULT_LAYER_MOTION, type Easing, type Keyframe, type MotionLayers, type MotionTracks,
} from '@verse-cast/shared'

const IN_OUT: Easing = { type: 'bezier', x1: 0.42, y1: 0, x2: 0.58, y2: 1 }
const key = (time: number, value: Keyframe['value'], easing: Easing = EASE_OUT): Keyframe => ({ time, value, easing })
const box = createCanvasElement({ id: 'a', width: 650, x: 100, fill: { type: 'solid', color: '#000000', opacity: 0.5 } })
const WIDTH = [key(0, 0), key(400, 800, IN_OUT), key(700, null)]
const play = (tracks: MotionTracks, state: 'in' | 'change' | 'out' = 'in', element = box) => motionPlay(element, { tracks }, state)

test('la largeur atteint exactement chaque valeur : 0, 800, puis les 650 px du dessin', () => {
  assert.deepEqual([0, 400, 700, 900].map((time) => trackValueAt(box, 'in', 'width', WIDTH, time)), [0, 800, 650, 650])
  assert.deepEqual(play({ width: WIDTH }).frames.map(({ offset, width }) => [offset, width]), [[0, '0px'], [400 / 700, '800px'], [1, '650px']])
})

test('chaque segment garde sa propre courbe', () => {
  const { frames } = play({ width: WIDTH })
  assert.deepEqual(frames.map(({ easing }) => easing), [easingCss(EASE_OUT), easingCss(IN_OUT), 'linear'])
  assert.equal(Math.round(trackValueAt(box, 'in', 'width', WIDTH, 550) as number), 725)
  const bounced = play({ width: [key(0, 0, { type: 'bounce' }), key(300, null)] }).frames
  assert.ok(bounced.length > 15 && bounced.every(({ width }) => Number.parseFloat(String(width)) >= 0))
})

test('les propriétés avancent ensemble, chacune à son rythme', () => {
  const linear = EASING_PRESETS[0]!.easing
  const tracks: MotionTracks = { width: WIDTH, x: [key(200, -300, linear), key(1000, null)], rotation: [key(0, 90), key(333, null)] }
  const { frames, duration } = play(tracks)
  assert.equal(duration, 1000)
  const at = (time: number) => frames.find((frame) => frame.transform && Math.abs(frame.offset! - time / 1000) < 1e-9)!.transform
  // Un départ tardif tient sa première valeur ; une piste finie garde la sienne.
  assert.match(String(at(0)), /^translate\(-300px, 0px\) rotate\(90deg\)/)
  assert.match(String(at(333)), /rotate\(0deg\)/)
  assert.equal(at(1000), 'translate(0px, 0px) rotate(0deg) scale(1)')
  assert.equal(frames.filter((frame) => frame.width).at(-1)!.offset, 1)
  assert.ok(frames.every((frame, index) => index === 0 || frame.offset! >= frames[index - 1]!.offset!))
})

test('les bouts suivent l’objet, et une image clé détachée garde sa valeur', () => {
  const values = (keys: Keyframe[]) => keys.map(({ value }) => value)
  assert.deepEqual(values(linkKeys(box, 'in', 'width', [key(500, 10), key(0, 5)])), [5, null])
  assert.deepEqual(values(linkKeys(box, 'out', 'width', [key(0, 5), key(500, 10)])), [null, 10])
  assert.deepEqual(values(linkKeys(box, 'change', 'width', [key(0, 5), key(100, 20), key(500, 10)])), [null, 20, null])
  assert.deepEqual(values(linkKeys(box, 'in', 'width', [...WIDTH, key(900, 1)])), [0, 800, 650, null])
  // Redimensionner l'objet déplace la fin de son animation.
  assert.equal(trackValueAt({ ...box, width: 500 }, 'in', 'width', WIDTH, 700), 500)
})

test('ajouter une image clé ne change pas le mouvement à cet instant', () => {
  const before = trackValueAt(box, 'in', 'width', WIDTH, 250)
  const keys = addKey(box, 'in', 'width', WIDTH, 250)
  assert.equal(keys.length, 4)
  assert.equal(trackValueAt(box, 'in', 'width', keys, 250), before)
  assert.equal(addKey(box, 'in', 'width', keys, 250), keys)
})

test('couleur, arrondi et découpe du texte passent par les variables du dessin', () => {
  const { frames } = play({ color: [key(0, '#ff0000'), key(400, null)], radius: [key(0, 100), key(400, null)] })
  assert.equal(frames[0]!['--vc-motion-fill'], 'rgba(255, 0, 0, 0.5)')
  assert.deepEqual([frames[0]!['--vc-motion-radius'], frames.at(-1)!['--vc-motion-radius']], ['100px', '0px'])
  const text = createCanvasElement({ text: createCanvasText({ color: '#00ff00' }) })
  const shown = play({ color: [key(0, '#ffffff'), key(400, null)], width: [key(0, 0), key(400, null)] }, 'in', text).frames.filter((frame) => frame['--vc-motion-text'])
  assert.deepEqual([shown[0]!['--vc-motion-text'], shown.at(-1)!['--vc-motion-text'], shown[0]!['--vc-motion-clip']], ['#ffffff', '#00ff00', 'inset(0px)'])
})

test('une animation simple se traduit en pistes', () => {
  const slide = { ...DEFAULT_LAYER_MOTION.in, delay: 100, effect: { type: 'slide', side: 'right', distance: 80 } as const }
  const { tracks } = tracksFromMotion(box, slide, 'in')
  assert.deepEqual(tracks.x!.map(({ time, value }) => [time, value]), [[100, 80], [600, null]])
  assert.deepEqual(tracksFromMotion(box, slide, 'out').tracks.x!.map(({ value }) => value), [null, 80])
  const blurred = tracksFromMotion(box, { ...slide, delay: 0, effect: { type: 'blur', amount: 4 } }, 'in')
  assert.deepEqual(blurred.tracks.blur!.map(({ value }) => value), [4, null])
  assert.deepEqual(play(blurred.tracks).frames.flatMap(({ filter }) => filter ?? []), ['blur(4px)', 'blur(0px)'])
})

test('un volet traduit en pistes découvre l’objet du même bord', () => {
  const wipe = { ...DEFAULT_LAYER_MOTION.in, effect: { type: 'wipe', side: 'right' } as const }
  const clips = (motion: Parameters<typeof motionPlay>[1]) => motionPlay(box, motion, 'in').frames.flatMap(({ clipPath }) => clipPath ?? [])
  const [simple, keyed] = [clips(wipe), clips(tracksFromMotion(box, wipe, 'in'))]
  assert.deepEqual([keyed[0], keyed.at(-1)], [simple[0], simple.at(-1)])
  const star = createCanvasElement({ shape: 'star', blur: 8 })
  const backdrop = motionPlay(star, tracksFromMotion(star, wipe, 'in'), 'in', 'backdrop').frames
  assert.deepEqual([backdrop[0]!.opacity, backdrop.at(-1)!.opacity, backdrop[0]!.clipPath], [0, 1, undefined])
})

test('décaler et ordonner des pistes déplacent tout le groupe', () => {
  assert.deepEqual(shiftTracks({ tracks: { width: WIDTH } }, -50).tracks.width!.map(({ time }) => time), [0, 400, 700])
  const objects = ['a', 'b'].map((id) => withMotion({ ...box, id }, 'screen', 'in', { tracks: { width: WIDTH } }))
  assert.deepEqual(orderMotions(objects, 'screen', 'in', 'sequence').map((item) => motionEnd(item.motion!.screen!.in)), [700, 1400])
})

test('interrompue, une piste repart de son aspect du moment jusqu’au dessin', () => {
  const next = play({ color: createTrack(box, 'in', 'color', {}), width: WIDTH })
  const resumed = resumePlay(next, { width: '300px', '--vc-motion-fill': 'rgba(200, 0, 0, 0.5)' }, ['width', '--vc-motion-fill'])
  assert.deepEqual([resumed.frames[0]!.width, resumed.frames.at(-1)!.width], ['300px', '650px'])
  const fills = resumed.frames.flatMap((frame) => frame['--vc-motion-fill'] ?? [])
  assert.deepEqual([fills[0], fills[10], fills.at(-1)], ['rgba(200, 0, 0, 0.5)', 'rgba(100, 0, 0, 0.5)', 'rgba(0, 0, 0, 0.5)'])
  assert.ok(animatedBy(resumed).includes('width'))
})

test('un objet en place réagit au verset suivant, sauf si son entrée dure encore', () => {
  const start: MotionLayers<null> = { run: 0, current: [], leaving: [], changed: new Set(), arrived: new Map() }
  const layers = () => [motionLayer('verse', box, null)]
  const entering = advanceLayers(start, layers(), 'in')
  assert.equal(advanceLayers(entering, layers(), 'change').changed.size, 0)
  const settled = { ...entering, arrived: new Map() }
  assert.deepEqual([...advanceLayers(settled, layers(), 'change').changed], ['verse:a'])
  assert.equal(advanceLayers(settled, [], 'out').changed.size, 0)
})
