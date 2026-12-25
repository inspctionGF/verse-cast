import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { startTestServer } from './harness.js'

let server: Awaited<ReturnType<typeof startTestServer>>

before(async () => {
  server = await startTestServer()
})
after(() => server.close())
beforeEach(async () => {
  await server.call('DELETE', '/api/queue')
  await server.call('POST', '/api/reset', {})
})

const live = async (stage = 'main') => (await server.call('GET', `/api/monitor/state?stage=${stage}`)).body.state

test('un verset envoyé arrive sur toutes les sorties', async () => {
  const { status } = await server.call('POST', '/api/display', { ref: 'Jean 3:16', translation: 'LSG' })
  assert.equal(status, 200)
  for (const stage of ['main', 'stream']) {
    const state = await live(stage)
    assert.equal(state.mode, 'verse')
    assert.equal(state.verses[0].text, 'Verset 16')
  }
})

test('la double langue affiche les deux traductions', async () => {
  await server.call('POST', '/api/display', {
    ref: 'Jean 3:16-17',
    translation: 'LSG',
    dual: true,
    secondaryTranslation: 'KWK',
  })
  const state = await live()
  assert.equal(state.layout, 'dual')
  assert.deepEqual(state.verses.map((verse: { text: string }) => verse.text), ['Verset 16 Verset 17', 'Vèsè 16 Vèsè 17'])
})

test('un long passage devient un seul paragraphe numéroté', async () => {
  await server.call('POST', '/api/display', { ref: 'Jean 3:16-19', translation: 'LSG' })
  assert.equal((await live()).verses.length, 4)
  await server.call('POST', '/api/display', { ref: 'Jean 3:16-20', translation: 'LSG' })
  const { verses } = await live()
  assert.equal(verses.length, 1)
  assert.equal(verses[0].reference, 'Jean 3:16-20')
  assert.match(verses[0].text, /^16 Verset 16 17 Verset 17 /)
})

test("une référence introuvable ne change pas l'antenne", async () => {
  await server.call('POST', '/api/display', { ref: 'Jean 3:16', translation: 'LSG' })
  assert.equal((await server.call('POST', '/api/display', { ref: 'Jean 4:1', translation: 'LSG' })).status, 404)
  assert.equal((await live()).verses[0].text, 'Verset 16')
})

test("l'écran noir se retire et rend le verset masqué", async () => {
  await server.call('POST', '/api/display', { ref: 'Jean 3:16', translation: 'LSG' })
  await server.call('POST', '/api/clear', { toggle: true })
  assert.equal((await live()).mode, 'black')
  await server.call('POST', '/api/clear', { toggle: true })
  assert.equal((await live()).verses[0].text, 'Verset 16')
})

test('le déroulé refuse les doublons et avance dans l’ordre choisi', async () => {
  await server.call('POST', '/api/queue', { ref: 'Jean 3:16', translation: 'LSG' })
  const { body } = await server.call('POST', '/api/queue', { ref: 'Jean 3:17', translation: 'LSG' })
  assert.equal((await server.call('POST', '/api/queue', { ref: 'jean 3:16', translation: 'LSG' })).status, 409)

  const ids = body.queue.map((item: { id: string }) => item.id).reverse()
  await server.call('PATCH', '/api/queue/reorder', { ids })
  const next = await server.call('POST', '/api/queue/next', {})
  assert.equal(next.body.queue.length, 1)
  assert.equal((await live()).verses[0].text, 'Verset 17')
})

test('un passage entre dans le déroulé en plusieurs écrans, en entier ou pas du tout', async () => {
  const item = (verse: number | string) => ({ ref: `Jean 3:${verse}`, translation: 'LSG' })
  await server.call('POST', '/api/queue', item(17))
  const added = await server.call('POST', '/api/queue/batch', { items: [item(16), item(17), item('18-20')] })
  assert.deepEqual(
    added.body.queue.map((entry: { reference: string }) => entry.reference),
    ['Jean 3:17', 'Jean 3:16', 'Jean 3:18-20'],
  )

  assert.equal((await server.call('POST', '/api/queue/batch', { items: [item(21), item(99)] })).status, 404)
  const tooMany = Array.from({ length: 198 }, (_, index) => item(`16-${17 + index}`))
  assert.equal((await server.call('POST', '/api/queue/batch', { items: tooMany })).status, 409)
  assert.equal((await server.call('GET', '/api/queue')).body.queue.length, 3)
})

test("l'historique garde une seule entrée par référence, la plus récente en tête", async () => {
  for (const ref of ['Jean 3:16', 'Jean 3:17', 'Jean 3:16']) {
    await server.call('POST', '/api/display', { ref, translation: 'LSG' })
  }
  const { history } = (await server.call('GET', '/api/history')).body
  assert.deepEqual(
    history.slice(0, 2).map((entry: { reference: string }) => entry.reference),
    ['Jean 3:16', 'Jean 3:17'],
  )
  assert.equal(history.filter((entry: { reference: string }) => entry.reference === 'Jean 3:16').length, 1)
})

test('un agenda enregistré se recharge dans le déroulé, limité à 200 éléments', async () => {
  const items = Array.from({ length: 202 }, (_, index) => ({ reference: `Jean 3:${index + 1}`, translation: 'LSG' }))
  const saved = await server.call('POST', '/api/agendas', { name: 'Culte', items })
  assert.equal(saved.status, 200)
  assert.equal((await server.call('POST', '/api/agendas', { name: 'culte', items })).status, 409)

  const loaded = await server.call('POST', `/api/agendas/${saved.body.agenda.id}/load`)
  assert.equal(loaded.body.queue.length, 200)
  assert.equal(loaded.body.truncated, 2)
})
