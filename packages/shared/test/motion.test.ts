import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  advanceLayers,
  copyMotionProfile,
  createCanvasElement,
  createCanvasText,
  DEFAULT_LAYER_MOTION,
  easeAt,
  EASING_PRESETS,
  motionLayer,
  motionPhase,
  motionPlay,
  orderMotions,
  passMotion,
  rebaseMotion,
  resumePlay,
  withEffect,
  withMotion,
  type CanvasDesign,
  type CanvasElement,
  type LayerMotion,
  type MotionLayers,
  type MotionMoment,
} from '@verse-cast/shared'

const preset = (id: string) => EASING_PRESETS.find((item) => item.id === id)!.easing
const near = (value: number, expected: number, message = '') => assert.ok(Math.abs(value - expected) < 0.003, `${message} ${value} ≠ ${expected}`)

test('chaque courbe part de 0 et arrive à 1, dans les deux sens', () => {
  for (const { id, easing } of EASING_PRESETS) {
    for (const direction of ['in', 'out'] as const) {
      assert.deepEqual([easeAt(easing, 0, direction), easeAt(easing, 1, direction)], [0, 1], id)
      near(easeAt(easing, 0.0001, direction), 0, id)
      near(easeAt(easing, 0.9999, direction), 1, id)
    }
  }
})

test('les courbes suivent les valeurs des navigateurs', () => {
  near(easeAt(preset('linear'), 0.3), 0.3)
  near(easeAt(preset('ease-in-out'), 0.5), 0.5)
  near(easeAt(preset('ease-in'), 0.5), 0.3154)
  assert.ok(easeAt(preset('back'), 0.7) > 1)
})

test('l’élastique oscille, le rebond non, et la sortie les joue à l’envers', () => {
  const values = (id: string) => Array.from({ length: 101 }, (_, index) => easeAt(preset(id), index / 100))
  assert.ok(Math.max(...values('elastic')) > 1.05 && values('elastic').slice(20, 100).some((value) => value < 1))
  assert.ok(Math.max(...values('bounce')) <= 1)
  near(easeAt(preset('bounce'), 0.2, 'out'), 1 - easeAt(preset('bounce'), 0.8))
})

const moment = (key: string, source = 'verse', mode: MotionMoment['mode'] = key ? 'verse' : 'empty'): MotionMoment => ({ key, source, mode })

test('l’entrée ne se joue qu’après un écran vide', () => {
  assert.equal(motionPhase(moment(''), moment('Jean 3:16'), false), 'in')
  assert.equal(motionPhase(moment('Jean 3:16'), moment('Jean 3:17'), false), 'change')
  assert.equal(motionPhase(moment('Jean 3:16'), moment('Psaumes 23:1'), false), 'change')
  assert.equal(motionPhase(moment('Jean 3:16'), moment('chant', 'song'), false), 'swap')
  assert.equal(motionPhase(moment('Jean 3:16'), moment('chant', 'verse'), false), 'change')
  assert.equal(motionPhase(moment('Jean 3:16'), moment(''), false), 'out')
  assert.equal(motionPhase(moment('Jean 3:16'), moment('Jean 3:16'), false), 'none')
})

test('ni l’écran noir ni la coupe n’attendent', () => {
  assert.equal(motionPhase(moment('Jean 3:16'), moment('Jean 3:16', 'verse', 'black'), false), 'none')
  assert.equal(motionPhase(moment('Jean 3:16', 'verse', 'black'), moment('Jean 3:17'), false), 'none')
  assert.equal(motionPhase(moment(''), moment('Jean 3:16'), true), 'none')
  assert.equal(motionPhase(moment('Jean 3:16'), moment('Jean 3:17'), true), 'none')
})

const object = (id: string, name = id) => createCanvasElement({ id, name })
const layers = (source: string, ...elements: CanvasElement[]) => elements.map((element) => motionLayer(source, element, source))
const start: MotionLayers<string> = { run: 0, current: [], leaving: [], changed: new Set(), arrived: new Map() }

test('cinq versets de suite : une seule entrée, puis une seule sortie', () => {
  const verse = () => layers('verse', object('texte'), object('cadre'))
  let state = advanceLayers(start, verse(), 'in')
  const entry = state.arrived.get('verse:texte')
  assert.deepEqual(entry, { run: 1, phase: 'in' })
  for (let index = 0; index < 4; index += 1) state = advanceLayers(state, verse(), 'change')
  assert.equal(state.arrived.get('verse:texte'), entry)
  assert.equal(state.leaving.length, 0)
  state = advanceLayers(state, [], 'out')
  assert.deepEqual(state.leaving.map(({ key, run, phase }) => [key, run, phase]), [
    ['verse:texte', 6, 'out'],
    ['verse:cadre', 6, 'out'],
  ])
})

test('un verset long prend la transition du texte, et un cadre identique reste fixe', () => {
  const short = advanceLayers(start, layers('verse', object('cadre', 'Cadre'), object('court', 'Court')), 'in')
  const long = advanceLayers(short, layers('verse', object('cadre~long', 'Cadre'), object('long', 'Long')), 'change')
  assert.deepEqual(long.current.map(({ key }) => key), ['verse:cadre', 'verse:long'])
  assert.deepEqual(long.arrived.get('verse:long'), { run: 2, phase: 'change' })
  assert.deepEqual(long.leaving.map(({ key, phase }) => [key, phase]), [['verse:court', 'change']])
})

test('deux animations différentes ne séparent pas un objet identique', () => {
  const still = withMotion(object('a', 'Cadre'), 'screen', 'in', DEFAULT_LAYER_MOTION.in)
  const state = advanceLayers(advanceLayers(start, layers('verse', still), 'in'), layers('verse', object('b', 'Cadre')), 'change')
  assert.equal(state.leaving.length, 0)
})

test('un contenu envoyé pendant la sortie rappelle les objets qui partaient', () => {
  const shown = advanceLayers(start, layers('verse', object('texte')), 'in')
  const leaving = advanceLayers(shown, [], 'out')
  const back = advanceLayers(leaving, layers('verse', object('texte')), 'in')
  assert.deepEqual([back.leaving.length, back.arrived.get('verse:texte')?.run], [0, 3])
  const other = advanceLayers(leaving, layers('song', object('texte', 'Paroles')), 'in')
  assert.deepEqual([other.current[0]!.key, other.leaving[0]!.key], ['song:texte', 'verse:texte'])
})

test('les clés restent uniques, même quand un objet reprend celle d’un autre', () => {
  let state = advanceLayers(start, layers('verse', object('a', 'Cadre')), 'in')
  state = advanceLayers(state, layers('verse', object('b', 'Cadre')), 'change')
  state = advanceLayers(state, layers('verse', object('b', 'Cadre'), object('a', 'Autre')), 'change')
  const keys = [...state.current, ...state.leaving].map(({ key }) => key)
  assert.equal(new Set(keys).size, 2)
})

const motion = (patch: Partial<LayerMotion>): LayerMotion => ({ ...DEFAULT_LAYER_MOTION.in, ...patch })

test('un objet tourné glisse dans le sens de la page', () => {
  const [first, last] = motionPlay({ ...object('a'), rotation: 90 }, motion({ effect: { type: 'slide', side: 'left', distance: 100 } }), 'in').frames
  assert.equal(first!.transform, 'translate(-100px, 0px) rotate(90deg) scale(1)')
  assert.equal(last!.transform, 'translate(0px, 0px) rotate(90deg) scale(1)')
})

test('le volet cache tout au départ, puis laisse la place des ombres', () => {
  const [first, last] = motionPlay(object('a'), motion({ effect: { type: 'wipe', side: 'left' } }), 'in').frames
  assert.equal(first!.clipPath, 'inset(-12px calc(100% + 12px) -12px -12px)')
  assert.equal(last!.clipPath, 'inset(-12px calc(0% + -12px) -12px -12px)')
})

test('un rebond n’éteint jamais un objet déjà visible', () => {
  for (const direction of ['in', 'out'] as const) {
    const { frames, easing } = motionPlay({ ...object('a'), opacity: 0.8 }, motion({ effect: { type: 'scale', from: 0.5 }, easing: { type: 'bounce' } }), direction)
    const values = frames.map((frame) => Number(frame.opacity))
    const rising = direction === 'in' ? values : [...values].reverse()
    assert.equal(easing, 'linear')
    assert.ok(rising.every((value, index) => index === 0 || value >= rising[index - 1]!))
    assert.deepEqual([rising[0], rising.at(-1)], [0, 0.8])
  }
})

test('le flou derrière une étoile s’estompe au lieu d’être découpé deux fois', () => {
  const star = createCanvasElement({ shape: 'star', blur: 10 })
  assert.deepEqual(Object.keys(motionPlay(star, motion({ effect: { type: 'wipe', side: 'top' } }), 'in', 'backdrop').frames[0]!), ['opacity'])
})

test('une animation interrompue reprend de son aspect du moment', () => {
  const current = { opacity: '0.4', transform: 'matrix(1, 0, 0, 1, 50, 0)' }
  const play = resumePlay(motionPlay(object('a'), motion({ delay: 400 }), 'in'), current, ['opacity', 'transform'])
  assert.deepEqual(play.frames, [current, { opacity: 1, transform: 'translate(0px, 0px) rotate(0deg) scale(1)' }])
  assert.equal(play.delay, 0)
})

test('un fondu refuse le rebond, et un volet garde le côté du glissement', () => {
  assert.equal(withEffect(motion({ effect: { type: 'scale', from: 0 }, easing: { type: 'bounce' } }), 'fade').easing.type, 'bezier')
  assert.deepEqual(withEffect(motion({ effect: { type: 'slide', side: 'top', distance: 10 } }), 'wipe').effect, { type: 'wipe', side: 'top' })
})

test('à la suite et en cascade calculent les délais', () => {
  const objects = [object('a'), object('b'), object('c')].map((element) => withMotion(element, 'obs', 'in', motion({ duration: 300 })))
  const delays = (order: Parameters<typeof orderMotions>[3]) => orderMotions(objects, 'obs', 'in', order).map((element) => element.motion!.obs!.in!.delay)
  assert.deepEqual([delays('together'), delays('sequence'), delays('stagger')], [[0, 0, 0], [0, 300, 600], [0, 100, 200]])
})

test('chaque profil garde ses réglages quand l’autre est enregistré', () => {
  const base: CanvasDesign = { background: { type: 'none' }, elements: [{ ...object('a'), text: createCanvasText() }] }
  const edit = (profile: 'screen' | 'obs', duration: number): CanvasDesign => ({ ...base, elements: base.elements.map((element) => withMotion(element, profile, 'in', motion({ duration }))) })
  const merged = rebaseMotion(edit('screen', 100), base, edit('obs', 900)).elements[0]!.motion!
  assert.deepEqual([merged.screen!.in!.duration, merged.obs!.in!.duration], [100, 900])
  // Un profil modifié des deux côtés garde la version du brouillon.
  assert.equal(rebaseMotion(edit('obs', 100), base, edit('obs', 900)).elements[0]!.motion!.obs!.in!.duration, 100)
  const copied = copyMotionProfile(edit('screen', 100), 'screen', 'obs').elements[0]!.motion!
  assert.deepEqual(copied.obs, copied.screen)
  assert.notEqual(copied.obs, copied.screen)
})

test('un changement de verset ne prend jamais l’animation d’entrée', () => {
  const animated = withMotion(object('a'), 'screen', 'in', motion({ effect: { type: 'slide', side: 'left', distance: 90 } }))
  const design: CanvasDesign = { background: { type: 'none' }, elements: [animated], motion: { screen: { enabled: true, change: null } } }
  const theme = { transitionMs: 250 }
  assert.equal(passMotion(animated, design, theme, 'screen', 'in', 'in')!.effect.type, 'slide')
  assert.deepEqual([passMotion(animated, design, theme, 'screen', 'change', 'in')!.effect.type, passMotion(animated, design, theme, 'screen', 'change', 'in')!.duration], ['fade', 250])
  // L'autre profil n'est pas activé : rien ne bouge.
  assert.equal(passMotion(animated, design, theme, 'obs', 'in', 'in'), null)
  assert.equal(passMotion(animated, { ...design, motion: { screen: { enabled: false, change: null } } }, theme, 'screen', 'in', 'in'), null)
})
