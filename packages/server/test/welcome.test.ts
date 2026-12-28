import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { DEFAULT_STAGE_SCREEN, type StageDisplayState } from '@verse-cast/shared'
import { startTestServer } from './harness.js'

let server: Awaited<ReturnType<typeof startTestServer>>
before(async () => {
  server = await startTestServer()
})
after(() => server.close())

async function call(method: 'GET' | 'POST' | 'PATCH', url: string, payload?: object) {
  const { status, body } = await server.call(method, url, payload)
  assert.ok(status < 300, `${method} ${url} : ${status}`)
  return body
}
const state = async (id: string): Promise<StageDisplayState> => (await call('GET', `/api/monitor/state?stage=${id}`)).state
const setScreen = (id: string, patch: object) => call('PATCH', `/api/stages/${id}`, { screen: { ...DEFAULT_STAGE_SCREEN, ...patch } })

test('au démarrage, chaque sortie a son accueil : transparente, avec un fond, retour scène et horloge', async () => {
  await call('POST', '/api/stages', { name: 'Scène', role: 'scene' })
  await call('POST', '/api/stages', { name: 'Heure', role: 'horloge' })
  await setScreen('main', { background: { mode: 'color', color: '#112233', url: null, opacity: 1 } })
  // Une suite déjà préparée ne cache pas l'accueil.
  await call('POST', '/api/queue', { ref: 'Jean 3:16' })
  const { stages } = (await call('GET', '/api/stages')).registry
  const seen = await Promise.all(stages.map(async ({ id }: { id: string }) => (await state(id)).welcome))
  assert.deepEqual(seen, [
    { name: 'Grand écran' },
    { name: 'OBS / Stream' },
    { name: 'Scène', clock: true },
    { name: 'Heure', clock: true },
  ])
  assert.equal((await state('stream')).theme.outputTransparent, true)
})

test('l’interrupteur « Fond transparent » agit sur la sortie OBS d’origine', async () => {
  await call('PATCH', '/api/stages/stream', { output: { transparent: false } })
  assert.equal((await state('stream')).theme.outputTransparent, false)
  await call('PATCH', '/api/stages/stream', { output: { transparent: true } })
  assert.equal((await state('stream')).theme.outputTransparent, true)
})

const shown = async () => {
  const { stages } = (await call('GET', '/api/stages')).registry
  const states: StageDisplayState[] = await Promise.all(stages.map(({ id }: { id: string }) => state(id)))
  return states.filter(({ welcome }) => welcome).map(({ welcome }) => welcome!.name)
}

test('« Vider le programme » libère la caméra et l’horloge, et respecte le fond de l’église', async () => {
  await call('DELETE', '/api/queue')
  await call('POST', '/api/reset', {})
  assert.deepEqual(await shown(), ['Scène'])
  await setScreen('main', {})
  assert.deepEqual(await shown(), ['Grand écran', 'Scène'])
})

test('une sortie vide montre l’accueil, un envoi ciblé ne l’enlève que là où il va', async () => {
  await call('POST', '/api/display', { ref: 'Jean 3:16', stageIds: ['stream'] })
  assert.deepEqual(await shown(), ['Grand écran', 'Scène'])
  await call('POST', '/api/display', { ref: 'Jean 3:16' })
  assert.deepEqual(await shown(), [])
  await call('POST', '/api/reset', {})
  assert.deepEqual(await shown(), ['Grand écran', 'Scène'])
})

test('l’écran noir reste noir, et chaque sortie peut choisir', async () => {
  await call('POST', '/api/clear', {})
  assert.deepEqual(await shown(), [])
  await call('POST', '/api/reset', {})
  await setScreen('main', { welcome: 'never' })
  await setScreen('stream', { welcome: 'always' })
  assert.deepEqual(await shown(), ['OBS / Stream', 'Scène'])
})
