import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import { after, before, test } from 'node:test'
import { CANVAS_TEMPLATES, copyMotionProfile, DEFAULT_LAYER_MOTION, DEFAULT_THEME, withDesignMotion, withMotion, type CanvasDesign, type LayerMotion, type MotionProfileId, type ThemeConfig } from '@verse-cast/shared'
import { startTestServer } from './harness.js'

let server: Awaited<ReturnType<typeof startTestServer>>
before(async () => {
  server = await startTestServer()
})
after(() => server.close())

const stateOf = async (stage: string) => (await server.call('GET', `/api/monitor/state?stage=${stage}`)).body.state
const slide: LayerMotion = { effect: { type: 'slide', side: 'left', distance: 200 }, duration: 700, delay: 150, easing: { type: 'elastic' } }

const animate = (design: CanvasDesign, profile: MotionProfileId, motion: LayerMotion): CanvasDesign =>
  withDesignMotion({ ...design, elements: design.elements.map((element) => withMotion(withMotion(element, profile, 'in', motion), profile, 'out', DEFAULT_LAYER_MOTION.out)) }, profile, { enabled: true })

const base: ThemeConfig = { ...DEFAULT_THEME, canvas: CANVAS_TEMPLATES.find(({ id }) => id === 'classique')!.create() }
const edited = (theme: ThemeConfig, profile: MotionProfileId, duration: number): ThemeConfig => ({ ...theme, canvas: animate(theme.canvas!, profile, { ...slide, duration }) })
const durations = (theme: ThemeConfig) => (['screen', 'obs'] as const).map((profile) => theme.canvas!.elements[0]!.motion?.[profile]?.in?.duration)

test('chaque sortie reçoit son profil, automatique ou choisi', async () => {
  assert.deepEqual([(await stateOf('main')).motionProfile, (await stateOf('stream')).motionProfile], ['screen', 'obs'])
  assert.equal((await server.call('PATCH', '/api/stages/main', { output: { motion: 'obs' } })).status, 200)
  assert.equal((await stateOf('main')).motionProfile, 'obs')
  await server.call('PATCH', '/api/stages/main', { output: { motion: null } })
  assert.equal((await stateOf('main')).motionProfile, 'screen')
  assert.equal((await server.call('PATCH', '/api/stages/main', { output: { motion: 'salle' } })).status, 400)
})

test('les animations sont enregistrées avec le thème et relues telles quelles', async () => {
  const theme = edited(base, 'screen', 700)
  const { preset } = (await server.call('POST', '/api/themes', { name: 'Animé', theme })).body
  await server.call('POST', '/api/stages/main/theme', { themeId: preset.id })
  const saved = (await stateOf('main')).theme.canvas
  assert.deepEqual(saved.elements[0].motion, theme.canvas!.elements[0]!.motion)
  assert.deepEqual(saved.motion, theme.canvas!.motion)
})

test('une animation hors limites est refusée', async () => {
  const send = (motion: unknown) =>
    server.call('POST', '/api/stages/main/theme/preview', { theme: { ...base, canvas: { ...base.canvas!, elements: [{ ...base.canvas!.elements[0]!, motion: { screen: { in: motion, out: null } } }] } } })
  assert.equal((await send(slide)).status, 200)
  for (const broken of [{ ...slide, duration: 60_000 }, { ...slide, effect: { type: 'spin' } }, { ...slide, easing: { type: 'bezier', x1: 2, y1: 0, x2: 1, y2: 1 } }]) assert.equal((await send(broken)).status, 400)
  await server.call('DELETE', '/api/stages/main/theme/draft')
})

test('les images clés sont relues telles quelles, et refusées hors limites', async () => {
  const key = (time: number, value: number | string | null) => ({ time, value, easing: { type: 'bezier', x1: 0, y1: 0, x2: 0.58, y2: 1 } })
  const send = (motion: unknown) =>
    server.call('POST', '/api/stages/main/theme/preview', { theme: { ...base, canvas: { ...base.canvas!, elements: [{ ...base.canvas!.elements[0]!, motion: { screen: motion } }] } } })
  const motion = { in: { tracks: { width: [key(0, 0), key(400, 800), key(700, null)], x: [key(0, -300), key(500, null)], color: [key(0, '#ff0000'), key(300, null)] } }, out: slide, change: { tracks: { scale: [key(0, null), key(100, 1.2), key(200, null)] } } }
  assert.equal((await send(motion)).status, 200)
  assert.deepEqual((await stateOf('main')).theme.canvas.elements[0].motion.screen, motion)
  const withKeys = (tracks: unknown) => send({ in: { tracks }, out: null })
  for (const tracks of [{ width: [key(0, -5)] }, { width: [key(99_999, 5)] }, { color: [key(0, 'url(evil)')] }, { width: [] }]) assert.equal((await withKeys(tracks)).status, 400)
  await server.call('DELETE', '/api/stages/main/theme/draft')
})

test('Écran puis OBS, enregistrés l’un après l’autre, gardent tous deux leurs réglages', async () => {
  const { preset } = (await server.call('POST', '/api/themes', { name: 'Partagé', theme: base })).body
  for (const stage of ['main', 'stream']) await server.call('POST', `/api/stages/${stage}/theme`, { themeId: preset.id })
  const draftOf = async (stage: string): Promise<ThemeConfig> => (await server.call('GET', `/api/stages/${stage}/theme`)).body.theme
  const draft = (stage: string, theme: ThemeConfig) => server.call('POST', `/api/stages/${stage}/theme/preview`, { theme, themeId: preset.id, live: false })
  // Les deux brouillons partent du même thème, avant tout enregistrement.
  await draft('main', edited(base, 'screen', 400))
  await draft('stream', edited(base, 'obs', 900))
  for (const stage of ['main', 'stream']) {
    assert.equal((await server.call('PUT', `/api/themes/${preset.id}`, { name: 'Partagé', theme: await draftOf(stage) })).status, 200)
    await server.call('POST', `/api/stages/${stage}/theme`, { themeId: preset.id })
  }
  assert.deepEqual(durations((await stateOf('main')).theme), [400, 900])
  assert.deepEqual(durations((await stateOf('stream')).theme), [400, 900])
})

test('les courbes de l’église sont gardées', async () => {
  const curve = { name: 'Louange', easing: { type: 'bezier', x1: 0.2, y1: 1.4, x2: 0.4, y2: 1 } }
  assert.equal((await server.call('PATCH', '/api/preferences', { motionCurves: [curve] })).status, 200)
  assert.deepEqual((await server.call('GET', '/api/preferences')).body.preferences.motionCurves, [curve])
  // Un autre réglage ne les efface pas.
  await server.call('PATCH', '/api/preferences', { ccliLicense: '1' })
  assert.deepEqual((await server.call('GET', '/api/preferences')).body.preferences.motionCurves, [curve])
})

test('copier un profil ne lie pas les deux', () => {
  const copied = copyMotionProfile(edited(base, 'screen', 300).canvas!, 'screen', 'obs')
  const later = edited({ ...base, canvas: copied }, 'obs', 800)
  assert.deepEqual(durations(later), [300, 800])
})

test('les fichiers copiés dans la régie et dans la sortie restent identiques', () => {
  const read = (path: string) => readFileSync(new URL(`../../../apps/${path}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
  for (const file of ['CanvasLayer.tsx', 'MotionCanvas.tsx', 'useCanvasMotion.ts']) assert.equal(read(`control/src/components/${file}`), read(`renderer/src/${file}`), file)
})

test('aucune feuille de style ne définit une variable réservée aux animations', () => {
  // Une valeur venue de l'interface remplacerait la couleur ou l'arrondi de chaque objet dans les aperçus.
  const apps = new URL('../../../apps/', import.meta.url)
  const sheets = globSync('{control,renderer}/src/**/*.css', { cwd: apps })
  assert.ok(sheets.length > 5)
  for (const sheet of sheets) assert.doesNotMatch(readFileSync(new URL(sheet.replaceAll('\\', '/'), apps), 'utf8'), /--vc-motion-[a-z]+\s*:/, sheet)
  const drawing = readFileSync(new URL('control/src/components/CanvasLayer.tsx', apps), 'utf8')
  for (const [, name] of drawing.matchAll(/var\((--[\w-]+)/g)) assert.match(name!, /^--vc-motion-/)
})

test('l’espace caméra est enregistré avec le thème', async () => {
  const canvas = CANVAS_TEMPLATES.find(({ id }) => id === 'camera-gauche')!.create()
  assert.equal((await server.call('POST', '/api/stages/main/theme/preview', { theme: { ...base, canvas } })).status, 200)
  assert.deepEqual((await stateOf('main')).theme.canvas.camera, { side: 'left', share: 'half' })
  await server.call('DELETE', '/api/stages/main/theme/draft')
})
