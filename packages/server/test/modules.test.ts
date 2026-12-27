import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { COMPANION_TOKEN_HEADER, resolveSongContent } from '@verse-cast/shared'
import { startTestServer } from './harness.js'

const LYRICS = '[Couplet]\nGrand Dieu\n> Gran Bondye\n\n[Refrain]\nGloire'

let server: Awaited<ReturnType<typeof startTestServer>>
let id: string

before(async () => {
  server = await startTestServer()
  id = (await server.call('POST', '/api/songs', { title: 'Grand Dieu', ccli: '123', lyrics: LYRICS })).body.song.id
})
after(() => server.close())
beforeEach(async () => {
  await server.call('DELETE', '/api/queue')
  await server.call('DELETE', '/api/history')
  await server.call('POST', '/api/reset', {})
})

const live = async (stage: string) => (await server.call('GET', `/api/monitor/state?stage=${stage}`)).body.state
const texts = async (stage: string) => (await live(stage)).verses.map((verse: { text: string }) => verse.text)
const stream = (contentOverride: object) => server.call('PATCH', '/api/stages/stream', { contentOverride })
const sendSong = (slide = 0, dual = true) => server.call('POST', '/api/display', { song: { id, slide }, dual })
const sendVerse = () => server.call('POST', '/api/display', { ref: 'Jean 3:16', translation: 'LSG' })

test('chaque sortie choisit ce qu’elle montre d’un chant', async () => {
  await sendSong()
  for (const [songs, expected] of [
    ['program', ['Grand Dieu', 'Gran Bondye']],
    ['lyrics', ['Grand Dieu']],
    ['translation', ['Gran Bondye']],
    ['hide', []],
  ] as const) {
    await stream({ songs })
    assert.deepEqual(await texts('stream'), expected)
    assert.deepEqual(await texts('main'), ['Grand Dieu', 'Gran Bondye'])
  }
  // Sans traduction, « traduction seule » garde les paroles plutôt qu'un écran vide.
  await stream({ songs: 'translation' })
  await sendSong(1)
  assert.deepEqual(await texts('stream'), ['Gloire'])
  assert.equal(resolveSongContent(false, { songs: 'both' }), 'both')
})

test('une sortie peut ne montrer que les chants', async () => {
  await stream({ verses: 'hide' })
  await sendVerse()
  assert.equal((await live('stream')).mode, 'empty')
  assert.equal((await live('main')).mode, 'verse')
  await sendSong()
  assert.equal((await live('stream')).mode, 'verse')
  await stream({})
})

test('un envoi ciblé laisse les autres écrans sur leur contenu', async () => {
  await sendVerse()
  const only = (stageIds: string[], slide = 1) => server.call('POST', '/api/display', { song: { id, slide }, stageIds })
  await only(['stream'])
  assert.deepEqual([await texts('main'), await texts('stream')], [['Verset 16'], ['Gloire']])

  // L'écran noir reste général, et chacun retrouve ensuite son contenu.
  await server.call('POST', '/api/clear', { toggle: true })
  assert.deepEqual([(await live('main')).mode, (await live('stream')).mode], ['black', 'black'])
  await only(['stream'], 0)
  assert.deepEqual([(await live('main')).mode, await texts('stream')], ['black', ['Grand Dieu']])
  await server.call('POST', '/api/clear', { toggle: true })
  await server.call('POST', '/api/clear', { toggle: true })
  assert.deepEqual([await texts('main'), await texts('stream')], [['Verset 16'], ['Grand Dieu']])

  await server.call('POST', '/api/reset', { stageIds: ['main'] })
  assert.deepEqual([await texts('main'), await texts('stream')], [[], ['Grand Dieu']])
  await sendSong(1)
  assert.deepEqual([await texts('main'), await texts('stream')], [['Gloire'], ['Gloire']])
})

test('un élément du déroulé garde ses écrans, jusque dans l’agenda', async () => {
  await sendVerse()
  await server.call('POST', '/api/queue', { song: { id, slide: 1 }, stageIds: ['stream'] })
  const { queue } = (await server.call('GET', '/api/queue')).body
  const items = queue.map(({ reference, translation, dual, song, stageIds }: Record<string, unknown>) => ({ reference, translation, dual, song, stageIds }))
  const { agenda } = (await server.call('POST', '/api/agendas', { name: 'Ciblé', items })).body
  await server.call('POST', `/api/agendas/${agenda.id}/load`, {})
  await server.call('POST', '/api/queue/next', {})
  assert.deepEqual([await texts('main'), await texts('stream')], [['Verset 16'], ['Gloire']])
  // Des écrans qui n'existent plus : l'envoi va partout plutôt que nulle part.
  await server.call('POST', '/api/display', { ref: 'Jean 3:17', translation: 'LSG', stageIds: ['disparue'] })
  assert.deepEqual([await texts('main'), await texts('stream')], [['Verset 17'], ['Verset 17']])
})

test('la diapositive suivante est annoncée, sauf à la fin', async () => {
  await sendSong(0)
  assert.equal((await live('main')).verses[0].song.next, 'Gloire')
  await sendSong(1)
  assert.equal((await live('main')).verses[0].song.next, undefined)
})

test('l’historique garde les deux langues et survit à un redémarrage, comme le déroulé', async () => {
  await server.call('POST', '/api/queue', { song: { id, slide: 0 }, dual: true })
  await sendVerse()
  await sendSong(0)
  await sendSong(1)
  const { history } = (await server.call('GET', '/api/history')).body
  assert.deepEqual(history.map((entry: { reference: string }) => entry.reference), ['Grand Dieu', 'Jean 3:16'])
  assert.equal(history[0].dual, true)
  assert.equal(history[0].song.slide, 1)

  const { SessionManager } = await import('../src/session/manager.js')
  const restarted = new SessionManager()
  assert.deepEqual(restarted.getHistory(), history)
  assert.equal(restarted.getQueue()[0]!.song!.id, id)
  await server.call('DELETE', '/api/history')
  assert.equal(new SessionManager().getHistory().length, 0)
})

test('un chant compte une fois par culte et sort dans le rapport CCLI', async () => {
  await sendSong(0)
  await sendSong(1)
  const { recordSongUse, songUsageCsv } = await import('../src/songs/usage.js')
  recordSongUse(id, Date.now() + 7 * 24 * 60 * 60_000)
  const summary = (await server.call('GET', '/api/songs?q=grand')).body.songs[0]
  assert.equal(summary.uses, 2)
  const { songs } = (await server.call('GET', '/api/songs/usage?days=30')).body
  assert.deepEqual([songs[0].title, songs[0].ccli, songs[0].uses], ['Grand Dieu', '123', 1])
  assert.equal((await server.call('GET', '/api/songs/usage?days=0')).status >= 400, true)
  const csv = songUsageCsv([{ id: 'x', title: '=1+1 "é"', uses: 1, lastUsedAt: 0 }])
  assert.ok(csv.startsWith('\ufeff') && csv.includes(`"'=1+1 ""é"""`))
})

test('un agenda signale les chants supprimés', async () => {
  const gone = (await server.call('POST', '/api/songs', { title: 'Perdu', lyrics: 'A' })).body.song.id
  const items = [
    { reference: 'Grand Dieu', translation: '', dual: false, song: { id, slide: 0 } },
    { reference: 'Perdu', translation: '', dual: false, song: { id: gone, slide: 0 } },
  ]
  const { agenda } = (await server.call('POST', '/api/agendas', { name: 'Modules', items })).body
  await server.call('DELETE', `/api/songs/${gone}`)
  assert.deepEqual((await server.call('GET', `/api/agendas/${agenda.id}`)).body.missingSongs, [gone])
})

test('le retour scène annonce le verset suivant, puis le déroulé, comme « Suivant » les enverra', async () => {
  await server.call('DELETE', '/api/queue')
  const scene = (await server.call('POST', '/api/stages', { name: 'Pupitre', role: 'scene' })).body.stage
  const next = async () => (await live(scene.id)).next
  const verse = (ref: string) => server.call('POST', '/api/display', { ref, translation: 'LSG' })
  await verse('Jean 3:16')
  assert.equal(await next(), '17 Verset 17')
  await verse('Jean 3:16-17')
  assert.equal(await next(), '18 Verset 18 19 Verset 19')
  await verse('Jean 3:21')
  assert.equal(await next(), undefined)
  await verse('Jean 3:16')
  await server.call('POST', '/api/queue', { song: { id, slide: 0 } })
  assert.equal(await next(), 'Grand Dieu\nGrand Dieu')
  await server.call('DELETE', '/api/queue')
  await server.call('DELETE', `/api/stages/${scene.id}`)
})

test('le retour scène garde les paroles en écran noir et annonce la suite', async () => {
  const add = async (role: string) => (await server.call('POST', '/api/stages', { name: role, role })).body.stage
  const scene = await add('scene')
  const clock = await add('horloge')
  assert.deepEqual([scene.themeId, clock.themeId, scene.ndi.enabled], ['retour-scene', 'horloge', false])
  assert.notEqual((await add('scene')).ndi.sourceName, scene.ndi.sourceName)

  await sendSong(1)
  assert.equal((await live(scene.id)).next, undefined)
  await server.call('POST', '/api/queue', { ref: 'Jean 3:16', translation: 'LSG' })
  assert.equal((await live(scene.id)).next, 'Jean 3:16\nVerset 16')
  assert.equal((await live('main')).next, undefined)

  await server.call('POST', '/api/clear', {})
  assert.equal((await live('main')).mode, 'black')
  assert.deepEqual(await texts(scene.id), ['Gloire'])
  assert.equal((await live(scene.id)).publicBlack, true)
  assert.equal((await live(clock.id)).mode, 'empty')

  await server.call('PATCH', `/api/stages/${scene.id}`, { enabled: false })
  assert.equal((await live(scene.id)).off, true)
  assert.deepEqual(await texts(scene.id), [])
})

test('fond et image propres à une sortie, sans toucher aux autres', async () => {
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
  const upload = async (name: string) => (await server.call('POST', '/api/assets', { filename: name, data: png })).body.url
  const [used, spare] = [await upload('Logo église.png'), await upload('Ancien.png')]
  const overlay = { enabled: true, url: used, position: 'top-right', scale: 20, opacity: 0.8, blur: 0, marginX: 10, marginY: 10 }
  const screen = { background: { mode: 'color', color: '#804020', url: null, opacity: 0.5 }, alwaysBackground: false, overlay }
  assert.equal((await server.call('PATCH', '/api/stages/stream', { screen })).status, 200)

  await server.call('POST', '/api/display', { ref: 'Jean 3:16', translation: 'LSG' })
  const state = await live('stream')
  assert.equal(state.theme.backgroundColor, '#402010')
  assert.equal(state.overlay.url, used)
  assert.equal((await live('main')).overlay, undefined)
  await server.call('POST', '/api/reset', {})
  assert.deepEqual([(await live('stream')).noBackground, (await live('stream')).overlay], [true, undefined])
  assert.equal((await server.call('PATCH', '/api/stages/stream', { screen: { ...screen, overlay: { ...overlay, url: 'https://ailleurs' } } })).status, 400)

  const media = async () => (await server.call('GET', '/api/assets')).body.media
  const logo = (await media()).find((item: { url: string }) => item.url === used)
  assert.deepEqual([logo.name, logo.usedBy], ['Logo église', ['sortie « OBS / Stream »']])
  const { body } = await server.call('DELETE', '/api/assets', {})
  assert.ok(body.kept === 1 && body.deleted >= 1)
  const left = (await media()).map((item: { url: string }) => item.url)
  assert.ok(left.includes(used) && !left.includes(spare) && left.includes('/fonds/aube.jpg'))
  assert.equal((await server.call('DELETE', '/api/assets', { urls: ['/fonds/aube.jpg', '/uploads/../settings.json'] })).body.deleted, 0)
})

test('deux sorties ne peuvent pas partager un nom NDI', async () => {
  const rename = (sourceName: string) => server.call('PATCH', '/api/stages/stream', { ndi: { sourceName } })
  assert.equal((await rename('versecast-main')).status, 409)
  assert.equal((await rename('  ')).status, 400)
  assert.equal((await rename('Eglise-Stream')).status, 200)
  assert.equal((await server.call('GET', '/api/stages/stream/ndi')).body.sourceName, 'Eglise-Stream')
})

test('le compagnon met l’écran noir puis rend le texte au second appui', async () => {
  const { pin } = (await server.call('POST', '/api/companion/setup', { enabled: true })).body
  const { token } = (await server.call('POST', '/api/companion/login', { pin })).body
  const press = () => server.call('POST', '/api/companion/clear', { toggle: true }, { [COMPANION_TOKEN_HEADER]: token })
  await server.call('POST', '/api/display', { ref: 'Jean 3:16', translation: 'LSG' })
  assert.equal((await press()).status, 200)
  assert.equal((await live('main')).mode, 'black')
  await press()
  assert.equal((await live('main')).verses[0].text, 'Verset 16')
  await server.call('POST', '/api/companion/setup', { enabled: false })
})
