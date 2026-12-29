import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { DEFAULT_STAGE_SCREEN, DEFAULT_THEME, resolveBackdrop, type CanvasFill, type StageDisplayState, type ThemeConfig } from '@verse-cast/shared'
import { startTestServer } from './harness.js'

const IMAGE = '/fonds/vitrail.jpg'
const MEDIA = '/fonds/aube.jpg'
const TILT = { type: 'tilt', amount: 28, x: 0.5, y: 0.5, angle: -10, band: 240, feather: 260 } as const
const MOTION = { type: 'motion', amount: 80, angle: 26 } as const
const DARK = { brightness: 0.8, contrast: 1, saturation: 1 }
const canvas = (background: CanvasFill) => ({ background, elements: [] })
const picture = (patch: object): CanvasFill => ({ type: 'image', url: IMAGE, fit: 'cover', opacity: 1, ...patch }) as CanvasFill
const designed: ThemeConfig = {
  ...DEFAULT_THEME,
  canvas: canvas(picture({ opacity: 0.8, imageBlur: TILT, adjust: DARK })),
  song: { ...DEFAULT_THEME, canvas: canvas(picture({ imageBlur: MOTION })) } as ThemeConfig['song'],
}

let server: Awaited<ReturnType<typeof startTestServer>>
let themeId: string
let video: string

before(async () => {
  server = await startTestServer()
  themeId = (await server.call('POST', '/api/themes', { name: 'Dessiné', theme: designed })).body.preset.id
  const payload = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(200)])
  video = JSON.parse((await server.inject({ method: 'POST', url: '/api/assets/file?name=boucle.mp4', payload, headers: { 'content-type': 'application/octet-stream' } })).body).url
})
after(() => server.close())

const patch = async (body: object) => assert.equal((await server.call('PATCH', '/api/stages/main', body)).status, 200)
const send = async (media: object | null) => assert.equal((await server.call('PUT', '/api/media-layer', { media, stageIds: ['main'] })).status, 200)
const live = async (): Promise<StageDisplayState> => (await server.call('GET', '/api/monitor/state?stage=main')).body.state
const backdrop = async (kind: 'verse' | 'song' = 'verse') => resolveBackdrop(await live(), kind, false)
const background = (mode: string) => ({ screen: { ...DEFAULT_STAGE_SCREEN, background: { mode, color: '#000000', url: MEDIA, opacity: 0.5 } } })

beforeEach(async () => {
  await send(null)
  await patch({ themeId: 'default', ...background('theme') })
  await server.call('POST', '/api/display', { ref: 'Jean 3:16' })
})

test('le média envoyé prend les effets du thème, différents pour les versets et les chants', async () => {
  await patch({ themeId })
  await send({ url: MEDIA, fit: 'contain', opacity: 0.5 })
  const [verse, song] = [await backdrop('verse'), await backdrop('song')]
  assert.deepEqual(verse.media, { url: MEDIA, fit: 'contain', opacity: 0.4, blur: TILT, adjust: DARK })
  assert.deepEqual(song.media, { url: MEDIA, fit: 'contain', opacity: 0.5, blur: MOTION })
  // Deux clés : un effet se fond dans l'autre. Une vidéo garde la sienne, pour ne pas repartir du début.
  assert.notEqual(verse.key, song.key)
  await send({ url: video })
  assert.equal((await backdrop('verse')).key, (await backdrop('song')).key)
  assert.deepEqual((await backdrop('song')).media?.blur, MOTION)
})

test('choisir un thème garde le média et change ses effets', async () => {
  await send({ url: MEDIA })
  assert.equal((await backdrop()).media?.blur, undefined)
  await patch({ themeId })
  assert.deepEqual([(await backdrop()).media?.url, (await backdrop()).media?.blur], [MEDIA, TILT])
  await patch({ themeId: 'default' })
  assert.deepEqual([(await backdrop()).media?.url, (await backdrop()).media?.blur], [MEDIA, undefined])
})

test('le média réglé dans Sorties prend aussi les effets, et reste quand on choisit un thème', async () => {
  await patch(background('image'))
  await patch({ themeId })
  assert.deepEqual((await backdrop()).media, { url: MEDIA, fit: 'cover', opacity: 0.4, blur: TILT, adjust: DARK })
  assert.deepEqual((await backdrop('song')).media?.blur, MOTION)
})

test('une couleur de sortie ne prive pas le média de ses effets, et cède la place au thème choisi', async () => {
  await patch({ themeId })
  await patch(background('color'))
  assert.equal((await backdrop()).media, null)
  await send({ url: MEDIA })
  assert.deepEqual([(await backdrop()).media?.blur, (await backdrop('song')).media?.blur], [TILT, MOTION])
  await send(null)
  await patch({ themeId })
  assert.equal((await backdrop()).media?.url, IMAGE)
})

test('en direct dans Design, l’effet modifié se voit sur le média', async () => {
  await patch({ themeId })
  await send({ url: MEDIA })
  const theme = { ...designed, canvas: canvas(picture({ imageBlur: { type: 'gaussian', amount: 12 } })) }
  await server.call('POST', '/api/stages/main/theme/preview', { theme, themeId, live: true })
  assert.deepEqual((await backdrop()).media, { url: MEDIA, fit: 'cover', opacity: 1, blur: { type: 'gaussian', amount: 12 } })
  await server.call('DELETE', '/api/stages/main/theme/draft')
})
