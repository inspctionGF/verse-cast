import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { after, before, test } from 'node:test'
import { MAX_STAGES } from '@verse-cast/shared'
import { startTestServer } from './harness.js'

let server: Awaited<ReturnType<typeof startTestServer>>

before(async () => {
  server = await startTestServer()
})
after(() => server.close())

const screensOf = async (id: string) =>
  (await server.call('GET', '/api/stages')).body.registry.stages.find((stage: { id: string }) => stage.id === id).electron.displayIds
const project = (id: string, displayIds: string[]) => server.call('PATCH', `/api/stages/${id}`, { electron: { displayIds } })

test('une sortie occupe plusieurs écrans, sans doublon', async () => {
  assert.equal((await project('main', ['1', '2', '3', '2'])).status, 200)
  assert.deepEqual(await screensOf('main'), ['1', '2', '3'])
})

test('un écran pris par une autre sortie quitte la première, qui garde les siens', async () => {
  await project('main', ['1', '2', '3'])
  await project('stream', ['3', '4'])
  assert.deepEqual(await screensOf('main'), ['1', '2'])
  assert.deepEqual(await screensOf('stream'), ['3', '4'])
})

test('un autre réglage ne touche pas aux écrans', async () => {
  await project('main', ['1', '2'])
  await server.call('PATCH', '/api/stages/main', { name: 'Salle' })
  assert.deepEqual(await screensOf('main'), ['1', '2'])
})

test('un écran enregistré par une ancienne version est repris', async () => {
  const path = process.env.SETTINGS_PATH!
  const settings = JSON.parse(readFileSync(path, 'utf8'))
  settings.stages[0].electron = { openOnStart: false, displayId: '42' }
  settings.stages[1].electron = { openOnStart: false, displayId: null }
  writeFileSync(path, JSON.stringify(settings))
  assert.deepEqual(await screensOf('main'), ['42'])
  assert.deepEqual(await screensOf('stream'), [])
})

test('une sortie créée sur le modèle d’une autre ne prend pas ses écrans', async () => {
  await project('main', ['1'])
  const { stage } = (await server.call('POST', '/api/stages', { name: 'Hall', templateStageId: 'main' })).body
  assert.deepEqual(stage.electron.displayIds, [])
  assert.deepEqual(await screensOf('main'), ['1'])
})

test('un arrêt garde les derniers écrans, qu’une autre sortie peut reprendre', async () => {
  const lastOf = async (id: string) =>
    (await server.call('GET', '/api/stages')).body.registry.stages.find((stage: { id: string }) => stage.id === id).electron.lastDisplayIds
  const validate = (id: string, ids: string[]) => server.call('PATCH', `/api/stages/${id}`, { electron: { displayIds: ids, lastDisplayIds: ids } })
  await validate('main', ['1', '2', '3'])
  await project('main', ['1', '2'])
  await project('main', [])
  assert.deepEqual(await screensOf('main'), [])
  assert.deepEqual(await lastOf('main'), ['1', '2', '3'])
  await validate('stream', ['3'])
  assert.deepEqual(await lastOf('main'), ['1', '2'])
  assert.deepEqual(await lastOf('stream'), ['3'])
})

test('la limite de sorties est appliquée', async () => {
  const count = async () => (await server.call('GET', '/api/stages')).body.registry.stages.length
  while ((await count()) < MAX_STAGES) assert.equal((await server.call('POST', '/api/stages', { name: 'Écran', role: 'horloge' })).status, 200)
  assert.equal(MAX_STAGES, 12)
  assert.equal((await server.call('POST', '/api/stages', { name: 'De trop' })).status, 400)
})
