import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { startTestServer } from './harness.js'

const LYRICS = `[Couplet 1]
Grand Dieu
> Gran Bondye

[Refrain]
Nous te bénissons`

let server: Awaited<ReturnType<typeof startTestServer>>
let id: string

before(async () => {
  server = await startTestServer()
})
after(() => server.close())
beforeEach(async () => {
  await server.call('DELETE', '/api/queue')
  await server.call('POST', '/api/reset', {})
  id = (await server.call('POST', '/api/songs', { title: 'Grand Dieu', author: 'Ambroise', lyrics: LYRICS })).body.song.id
})

const live = async () => (await server.call('GET', '/api/monitor/state?stage=main')).body.state
const send = (slide: number, dual = false) => server.call('POST', '/api/display', { song: { id, slide }, dual })

test('la recherche trouve un chant par ses paroles, sans accents', async () => {
  const { songs } = (await server.call('GET', '/api/songs?q=benis')).body
  assert.ok(songs.some((song: { id: string }) => song.id === id))
  assert.equal((await server.call('GET', '/api/songs?q=introuvable')).body.songs.length, 0)
  assert.equal((await server.call('GET', `/api/songs?q=${encodeURIComponent('" OR *')}`)).status, 200)
})

test('un chant sans titre ou sans paroles est refusé', async () => {
  assert.equal((await server.call('POST', '/api/songs', { title: ' ', lyrics: 'A' })).status, 400)
  assert.equal((await server.call('POST', '/api/songs', { title: 'A', lyrics: '[Refrain]' })).status, 400)
})

test('une diapositive arrive à l’antenne, avec sa traduction en double langue', async () => {
  await send(0)
  let state = await live()
  assert.equal(state.layout, 'single')
  assert.equal(state.verses[0].text, 'Grand Dieu')
  await send(0, true)
  state = await live()
  assert.equal(state.layout, 'dual')
  assert.deepEqual(state.verses.map((verse: { text: string }) => verse.text), ['Grand Dieu', 'Gran Bondye'])
  await send(1, true)
  assert.equal((await live()).layout, 'single')
  assert.equal((await send(9)).status, 404)
})

test('modifier ou supprimer un chant ne touche pas l’antenne, même après un écran noir', async () => {
  await send(1)
  await server.call('PUT', `/api/songs/${id}`, { title: 'Autre', lyrics: 'Autre texte' })
  await server.call('DELETE', `/api/songs/${id}`)
  await server.call('POST', '/api/clear', { toggle: true })
  await server.call('POST', '/api/clear', { toggle: true })
  assert.equal((await live()).verses[0].text, 'Nous te bénissons')
})

test('après un chant, un verset revient avec sa traduction', async () => {
  await send(0)
  await server.call('POST', '/api/display', { ref: 'Jean 3:16', translation: 'LSG' })
  const state = await live()
  assert.equal(state.verses[0].text, 'Verset 16')
  assert.equal(state.verses[0].song, undefined)
})

test('versets et chants se suivent dans un même agenda', async () => {
  await server.call('POST', '/api/queue', { song: { id, slide: 0 } })
  // Une reprise en fin de culte est permise : chaque passage a sa place dans le déroulé.
  assert.equal((await server.call('POST', '/api/queue', { song: { id, slide: 0 } })).body.queue.length, 2)
  await server.call('POST', '/api/queue/next', {})
  const { queue } = (await server.call('POST', '/api/queue', { ref: 'Jean 3:16', translation: 'LSG' })).body
  assert.equal(queue[0].reference, 'Grand Dieu')

  const { agenda } = (await server.call('POST', '/api/agendas', { name: 'Mixte', items: queue })).body
  await server.call('DELETE', '/api/queue')
  await server.call('POST', `/api/agendas/${agenda.id}/load`)
  await server.call('POST', '/api/queue/next', {})
  assert.equal((await live()).verses[0].text, 'Grand Dieu')
  await server.call('POST', '/api/queue/next', {})
  assert.equal((await live()).verses[0].text, 'Verset 16')
})

test('un chant occupe une seule entrée de l’historique', async () => {
  await send(0)
  await send(1)
  const { history } = (await server.call('GET', '/api/history')).body
  const entries = history.filter((entry: { song?: { id: string } }) => entry.song?.id === id)
  assert.equal(entries.length, 1)
  assert.deepEqual(entries[0].song, { id, slide: 1 })
})

test('l’import signale les doublons et les fichiers sans paroles', async () => {
  const files = [
    { filename: 'Nouveau.txt', content: 'Alléluia' },
    { filename: 'Nouveau.txt', content: 'Alléluia' },
    { filename: 'Vide.txt', content: ' ' },
  ]
  const { body } = await server.call('POST', '/api/songs/import', { files })
  assert.equal(body.imported.length, 1)
  assert.deepEqual(body.duplicates, ['Nouveau'])
  assert.equal(body.errors[0].filename, 'Vide.txt')
})

test('un agenda exporté emporte ses chants et se rejoue sur un autre poste', async () => {
  const { queue } = (await server.call('POST', '/api/queue', { song: { id, slide: 1 } })).body
  const { agenda } = (await server.call('POST', '/api/agendas', { name: 'Voyage', items: queue })).body
  const bundle = (await server.call('GET', `/api/agendas/${agenda.id}/export`)).body
  assert.equal(bundle.songs[0].title, 'Grand Dieu')
  // Le nouvel ordinateur : ni agenda, ni chant portant ce titre et ces paroles.
  for (const song of (await server.call('GET', '/api/songs')).body.songs) await server.call('DELETE', `/api/songs/${song.id}`)
  await server.call('DELETE', `/api/agendas/${agenda.id}`)

  const imported = await server.call('POST', '/api/agendas/import', bundle)
  assert.equal(imported.status, 200)
  await server.call('POST', `/api/agendas/${imported.body.agenda.id}/load`)
  await server.call('POST', '/api/queue/next', {})
  assert.equal((await live()).verses[0].text, 'Nous te bénissons')
})

test('l’import d’un agenda n’écrase pas un chant local et retrouve son jumeau', async () => {
  const song = (await server.call('GET', `/api/songs/${id}`)).body.song
  const items = [{ reference: 'Grand Dieu', translation: '', dual: false, song: { id, slide: 0 } }]
  await server.call('POST', '/api/agendas/import', { name: 'A', items, songs: [{ ...song, lyrics: 'Écrasé' }] })
  assert.equal((await server.call('GET', `/api/songs/${id}`)).body.song.lyrics, song.lyrics)

  const count = (await server.call('GET', '/api/songs')).body.songs.length
  const twin = { ...song, id: 'autre-poste' }
  const { agenda } = (
    await server.call('POST', '/api/agendas/import', {
      name: 'B',
      items: [{ ...items[0], song: { id: 'autre-poste', slide: 0 } }],
      songs: [twin],
    })
  ).body
  assert.notEqual(agenda.items[0].song.id, 'autre-poste')
  assert.equal((await server.call('GET', '/api/songs')).body.songs.length, count)
})

test('un agenda aux chants invalides est refusé sans rien ajouter', async () => {
  const count = (await server.call('GET', '/api/songs')).body.songs.length
  const response = await server.call('POST', '/api/agendas/import', { name: 'C', items: [], songs: [{ id: 'x' }] })
  assert.equal(response.status, 400)
  assert.equal((await server.call('GET', '/api/songs')).body.songs.length, count)
})
