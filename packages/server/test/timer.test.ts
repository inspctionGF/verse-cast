import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { applyTimerAction, estimateTimerEnd, formatTimer, nextTimeOfDay, timerRemaining } from '@verse-cast/shared'
import { startTestServer } from './harness.js'

const MINUTE = 60_000
const steps = [
  { id: 'a', label: 'Louange', minutes: 20 },
  { id: 'b', label: 'Prédication', minutes: 35 },
]

test('le temps restant se lit sans ambiguïté, dépassement compris', () => {
  assert.deepEqual(
    [5 * MINUTE, 4 * MINUTE + 100, 1, 0, -500, -130_000, 65 * MINUTE].map(formatTimer),
    ['05:00', '04:01', '00:01', '00:00', '00:00', '−02:10', '1:05:00'],
  )
})

test('une heure passée vise le lendemain, une heure fausse est refusée', () => {
  const now = new Date(2026, 11, 24, 10, 0).getTime()
  assert.equal(nextTimeOfDay('10:30', now), now + 30 * MINUTE)
  assert.equal(nextTimeOfDay('09:00', now), new Date(2026, 11, 25, 9, 0).getTime())
  assert.equal(nextTimeOfDay('25:00', now), null)
})

test('pause, ajustement et reprise gardent le bon temps', () => {
  const act = (run: Parameters<typeof applyTimerAction>[0]['run'], action: Parameters<typeof applyTimerAction>[1], now: number) =>
    applyTimerAction({ run, steps }, action, now)!
  let run = act(null, { type: 'start', label: '', minutes: 5 }, 0)
  run = act(run, { type: 'pause' }, 2 * MINUTE)
  assert.equal(timerRemaining(run, 60 * MINUTE), 3 * MINUTE)
  run = act(run, { type: 'adjust', minutes: 1 }, 60 * MINUTE)
  run = act(run, { type: 'resume' }, 60 * MINUTE)
  assert.equal(timerRemaining(run, 61 * MINUTE), 3 * MINUTE)
  assert.equal(applyTimerAction({ run, steps }, { type: 'resume' }, 0), undefined)
})

test('le programme avance étape par étape et annonce sa fin', () => {
  const first = applyTimerAction({ run: null, steps }, { type: 'next-step' }, 0)!
  assert.equal(first.label, 'Louange')
  assert.equal(estimateTimerEnd({ run: first, steps }, 5 * MINUTE), 55 * MINUTE)
  // La louange déborde de 10 minutes : la fin est repoussée d'autant.
  assert.equal(estimateTimerEnd({ run: first, steps }, 30 * MINUTE), 65 * MINUTE)
  const second = applyTimerAction({ run: first, steps }, { type: 'next-step' }, 0)!
  assert.equal(second.label, 'Prédication')
  assert.equal(applyTimerAction({ run: second, steps }, { type: 'next-step' }, 0), undefined)
})

let server: Awaited<ReturnType<typeof startTestServer>>
before(async () => {
  server = await startTestServer()
})
after(() => server.close())
beforeEach(async () => {
  await server.call('POST', '/api/timer', { type: 'stop' })
  await server.call('POST', '/api/reset', {})
})

const live = async (stage = 'main') => (await server.call('GET', `/api/monitor/state?stage=${stage}`)).body.state
const start = () => server.call('POST', '/api/timer', { type: 'start', label: 'Bientôt', minutes: 5 })

test('le minuteur ne s’affiche que sur les sorties choisies', async () => {
  await server.call('PATCH', '/api/timer', { display: 'corner', stageIds: ['main'] })
  await start()
  assert.equal((await live()).timer.run.label, 'Bientôt')
  assert.equal((await live('stream')).timer, undefined)
  await server.call('PATCH', '/api/timer', { display: 'hidden' })
  assert.equal((await live()).timer, undefined)
})

test('en plein écran il laisse la place au texte ; l’écran noir le cache toujours', async () => {
  await server.call('PATCH', '/api/timer', { display: 'full', stageIds: ['main'] })
  await start()
  assert.equal((await live()).timer.mode, 'full')
  await server.call('POST', '/api/display', { ref: 'Jean 3:16', translation: 'LSG' })
  assert.equal((await live()).timer, undefined)
  await server.call('PATCH', '/api/timer', { display: 'corner' })
  assert.equal((await live()).timer.mode, 'corner')
  await server.call('POST', '/api/clear', {})
  assert.equal((await live()).timer, undefined)
})

test('un redémarrage du serveur ne perd ni le programme ni le temps', async () => {
  await server.call('PATCH', '/api/timer', { steps })
  const { timer } = (await server.call('POST', '/api/timer', { type: 'next-step' })).body
  const { TimerManager } = await import('../src/timer/manager.js')
  const restarted = new TimerManager().getState()
  assert.deepEqual(restarted.steps, steps)
  assert.equal(restarted.run!.endsAt, timer.run.endsAt)
})

test('les demandes invalides sont refusées', async () => {
  assert.equal((await server.call('POST', '/api/timer', { type: 'start', minutes: -5 })).status, 400)
  assert.equal((await server.call('POST', '/api/timer', { type: 'start-until', time: '99:99' })).status, 409)
  assert.equal((await server.call('POST', '/api/timer', { type: 'pause' })).status, 409)
  assert.equal((await server.call('PATCH', '/api/timer', { display: 'géant' })).status, 400)
})
