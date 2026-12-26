import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { resolveBackdrop, type DisplayState, type StageDisplayState } from '@verse-cast/shared'
import { startTestServer } from './harness.js'

let server: Awaited<ReturnType<typeof startTestServer>>
let video: string
const octets = { 'content-type': 'application/octet-stream' }
before(async () => {
  server = await startTestServer()
  const payload = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(200)])
  video = JSON.parse((await server.inject({ method: 'POST', url: '/api/assets/file?name=boucle.mp4', payload, headers: octets })).body).url
})
after(() => server.close())

const live = async (stage: string) => (await server.call('GET', `/api/monitor/state?stage=${stage}`)).body.state as StageDisplayState
const put = (body: object) => server.call('PUT', '/api/media-layer', body)
const verse = (ref: string) => server.call('POST', '/api/display', { ref, translation: 'LSG' })

test('le média et le texte changent chacun de leur côté', async () => {
  await verse('Jean 3:16')
  assert.equal((await put({ media: { url: video } })).status, 200)
  assert.deepEqual((await live('main')).media, { url: video, fit: 'cover', opacity: 1 })
  assert.equal((await live('main')).verses[0]!.text, 'Verset 16')

  const before = resolveBackdrop(await live('main'), 'verse', false)
  await verse('Jean 3:17')
  assert.equal((await live('main')).verses[0]!.text, 'Verset 17')
  assert.deepEqual(resolveBackdrop(await live('main'), 'song', false), before)

  await server.call('POST', '/api/reset', {})
  assert.deepEqual([(await live('main')).mode, (await live('main')).media?.url], ['empty', video])
  await put({ media: null, transition: 'cut' })
  assert.deepEqual([(await live('main')).media, (await live('main')).mediaTransition], [undefined, 'cut'])
})

test('une sortie transparente ne reçoit un média que si elle est visée', async () => {
  await put({ media: { url: video } })
  assert.equal((await live('stream')).media, undefined)
  await put({ media: { url: '/fonds/aube.jpg', fit: 'contain', opacity: 0.4 }, stageIds: ['stream'] })
  assert.deepEqual([(await live('main')).media?.url, (await live('stream')).media?.url], [video, '/fonds/aube.jpg'])
})

test('un média à l’antenne ne peut pas être supprimé, un média inconnu est refusé', async () => {
  await put({ media: { url: video } })
  assert.deepEqual((await server.call('DELETE', '/api/assets', { urls: [video] })).body, { ok: true, deleted: 0, kept: 1 })
  assert.equal((await put({ media: { url: '/uploads/absent.mp4' } })).status, 404)
  assert.equal((await put({ media: { url: '/uploads/../settings.json' } })).status, 400)
  await put({ media: null })
  assert.equal((await server.call('DELETE', '/api/assets', { urls: [video] })).body.deleted, 1)
})

test('le fond garde sa clé entre deux textes du même thème', () => {
  const state = { mode: 'verse', layout: 'single', verses: [], theme: { backgroundColor: '#112233', backgroundImage: '/uploads/a.mp4' } } as unknown as DisplayState
  assert.equal(resolveBackdrop(state, 'verse', false).key, resolveBackdrop(state, 'song', false).key)
})

test('la recherche porte sur tous les chants et indique leurs recueils', async () => {
  const payload = JSON.stringify({ Text: 'Recueil A', Songs: [{ ID: 1, Text: 'Grâce infinie', Verses: [{ Text: 'De notre Dieu' }] }] })
  await server.inject({ method: 'POST', url: '/api/songbooks/import?filename=a.json', payload, headers: octets })
  await server.call('POST', '/api/songs', { title: 'Grâce seule', lyrics: 'Par la foi' })
  const { body } = await server.call('GET', '/api/songbooks')
  assert.deepEqual([body.songbooks.length, body.unfiled], [1, 1])
  const titles = async (query: string) => (await server.call('GET', `/api/songs?${query}`)).body.songs.map((song: { title: string; books?: string }) => [song.title, song.books])
  assert.deepEqual((await titles('songbook=aucun')).map(([title]: string[]) => title), ['Grâce seule'])
  const found = Object.fromEntries(await titles('q=grace'))
  assert.match(found['Grâce infinie'], /^Recueil A/)
  assert.equal(found['Grâce seule'], undefined)
  assert.equal(Object.keys(found).length, 2)
})
