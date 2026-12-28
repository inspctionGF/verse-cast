import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { startTestServer } from './harness.js'

const lines = (name: string, count: number) => Array.from({ length: count }, (_, index) => `${name}${index + 1}`)
const text = (name: string, from: number, to: number) => lines(name, to).slice(from - 1).join('\n')

let server: Awaited<ReturnType<typeof startTestServer>>
let id: string

before(async () => {
  server = await startTestServer()
  // Un recueil importé donne des couplets entiers.
  const payload = JSON.stringify({ Text: 'Recueil', Songs: [{ ID: 1, Text: 'Importé', Verses: [{ Text: lines('a', 8).join('\r\n') }, { Tag: 1, Text: lines('r', 2).join('\n') }] }] })
  await server.inject({ method: 'POST', url: '/api/songbooks/import?filename=r.json', payload, headers: { 'content-type': 'application/octet-stream' } })
  id = (await server.call('GET', '/api/songs')).body.songs[0].id
})
after(() => server.close())

const setLines = (stage: string, songLines: number | null) => server.call('PATCH', `/api/stages/${stage}`, { contentOverride: { songLines } })
const live = async (stage: string) => (await server.call('GET', `/api/monitor/state?stage=${stage}`)).body
const shown = async (stage: string) => (await live(stage)).state.verses[0].text
const send = (slide: number) => server.call('POST', '/api/display', { song: { id, slide } })
const next = () => server.call('POST', '/api/command', { type: 'next' })

test('chaque sortie découpe un chant importé selon ses propres lignes', async () => {
  await send(0)
  assert.equal(await shown('main'), text('a', 1, 8))
  assert.equal((await setLines('main', 4)).status, 200)
  await setLines('stream', 2)
  const seen: string[][] = []
  for (let step = 0; step < 5; step += 1) {
    if (step > 0) assert.equal((await next()).status, 200)
    seen.push([await shown('main'), await shown('stream')])
  }
  assert.deepEqual(seen, [
    [text('a', 1, 4), text('a', 1, 2)],
    [text('a', 1, 4), text('a', 3, 4)],
    [text('a', 5, 8), text('a', 5, 6)],
    [text('a', 5, 8), text('a', 7, 8)],
    [text('r', 1, 2), text('r', 1, 2)],
  ])
})

test('un écran qui ne change pas garde son identité, et la suite est la sienne', async () => {
  await send(0)
  const first = (await live('main')).state.verses[0].song
  await send(1)
  const second = (await live('main')).state.verses[0].song
  assert.equal(second.screen, first.screen)
  // Le repère de la régie avance, pas l'écran ; la sortie la plus fine n'en a pas besoin.
  assert.deepEqual([first.step, second.step], [{ line: 0, count: 2 }, { line: 2, count: 2 }])
  assert.equal((await live('stream')).state.verses[0].song.step, undefined)
  assert.equal(second.next, text('a', 5, 8))
  assert.equal((await live('stream')).state.verses[0].song.next, text('a', 5, 6))
  const preview = (await server.call('GET', `/api/verse/preview?song=${id}&slide=1&stage=main`)).body
  assert.equal(preview.verses[0].text, text('a', 1, 4))
})

test('changer les lignes en direct garde les paroles et les diapositives du déroulé', async () => {
  await send(2)
  await server.call('POST', '/api/queue', { song: { id, slide: 4 } })
  await setLines('stream', 4)
  assert.equal(await shown('stream'), text('a', 5, 8))
  assert.equal((await live('main')).program.song.cue.slide, 1)
  assert.equal((await server.call('GET', '/api/queue')).body.queue[0].song.slide, 2)
  await server.call('DELETE', '/api/queue')
  await next()
  assert.equal(await shown('stream'), text('r', 1, 2))
  assert.equal((await setLines('stream', 99)).status, 400)
})

test('le dessin des chants vaut aussi pour un chant importé', async () => {
  const { theme } = (await live('main')).state
  const song = { ...theme, song: undefined, fontSize: 91 }
  const created = (await server.call('POST', '/api/themes', { name: 'Chants', theme: { ...theme, song } })).body
  await server.call('PATCH', '/api/stages/main', { themeId: created.preset.id })
  await send(0)
  assert.equal((await live('main')).state.theme.song.fontSize, 91)
})

const addSong = async (title: string, count: number) =>
  (await server.call('POST', '/api/songs', { title, lyrics: lines('b', count).join('\n'), linesPerSlide: 0 })).body.song.id as string

test('chaque sortie remplit ses écrans dans l’ordre, sans équilibrer', async () => {
  await setLines('main', 6)
  await setLines('stream', 2)
  const walk = async (song: string, steps: number) => {
    await server.call('POST', '/api/display', { song: { id: song, slide: 0 } })
    const seen: string[][] = []
    for (let step = 0; step < steps; step += 1) {
      if (step > 0) assert.equal((await next()).status, 200)
      seen.push([await shown('main'), await shown('stream')])
    }
    return seen
  }
  assert.deepEqual(await walk(await addSong('Dix lignes', 10), 5), [
    [text('b', 1, 6), text('b', 1, 2)],
    [text('b', 1, 6), text('b', 3, 4)],
    [text('b', 1, 6), text('b', 5, 6)],
    [text('b', 7, 10), text('b', 7, 8)],
    [text('b', 7, 10), text('b', 9, 10)],
  ])
  assert.deepEqual((await walk(await addSong('Cinq lignes', 5), 3)).map(([, stream]) => stream), [text('b', 1, 2), text('b', 3, 4), text('b', 5, 5)])
})

test('un envoi vers OBS seul, puis Suivant, laisse le Grand écran en place', async () => {
  await send(0)
  const before = await shown('main')
  const song = await addSong('OBS seul', 4)
  assert.equal((await server.call('POST', '/api/display', { song: { id: song, slide: 0 }, stageIds: ['stream'] })).status, 200)
  assert.equal(await shown('stream'), text('b', 1, 2))
  assert.equal((await next()).status, 200)
  assert.equal(await shown('stream'), text('b', 3, 4))
  assert.equal(await shown('main'), before)
})

test('la régie sait ce que Suivant enverra, et sa transition est respectée', async () => {
  const { nextSongSlide } = await import('../src/display/resolve.js')
  const song = await addSong('Suite', 4)
  await server.call('POST', '/api/display', { song: { id: song, slide: 0 } })
  assert.deepEqual(nextSongSlide({ id: song, slide: 0 }), { reference: 'Suite · Paroles (2/2)', song: { id: song, slide: 1 } })
  assert.equal(nextSongSlide({ id: song, slide: 1 }), null)
  assert.equal((await server.call('POST', '/api/command', { type: 'next', transition: 'cut' })).status, 200)
  assert.equal((await live('stream')).state.transition, 'cut')
  assert.equal(await shown('stream'), text('b', 3, 4))
})
