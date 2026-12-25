import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { applyTimerAction, DEFAULT_TIMER_LOOK, estimateTimerEnd, formatTimer, formatTimerAs, nextTimeOfDay, parseTimerProgram, readTimer, readTimerProgram, timerRemaining, writeTimerProgram } from '@verse-cast/shared'
import { startTestServer } from './harness.js'

const MINUTE = 60_000
const steps = [
  { id: 'a', label: 'Louange', minutes: 20 },
  { id: 'b', label: 'Prédication', minutes: 35 },
]

test('le temps restant se lit sans ambiguïté, dépassement compris', () => {
  assert.deepEqual(
    [5 * MINUTE, 4 * MINUTE + 100, 1, 0, -500, -130_000, 65 * MINUTE].map((ms) => formatTimer(ms)),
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

test('chronomètre : il monte, s’ajuste dans le bon sens et ne descend pas sous zéro', () => {
  const rules = DEFAULT_TIMER_LOOK
  let run = applyTimerAction({ run: null, steps }, { type: 'start-up', label: '' }, 0)!
  assert.equal(readTimer(run, 65_900, rules).text, '01:05')
  run = applyTimerAction({ run, steps }, { type: 'adjust', minutes: 1 }, 60_000)!
  assert.equal(readTimer(run, 60_000, rules).text, '02:00')
  run = applyTimerAction({ run, steps }, { type: 'adjust', minutes: -9 }, 60_000)!
  assert.equal(readTimer(run, 60_000, rules).text, '00:00')
})

test('alertes, progression et formats', () => {
  const run = applyTimerAction({ run: null, steps }, { type: 'start', label: '', minutes: 5 }, 0)!
  const at = (seconds: number, extra = {}) => readTimer(run, seconds * 1000, { ...DEFAULT_TIMER_LOOK, ...extra })
  assert.deepEqual([10, 245, 275, 301].map((second) => at(second).phase), ['normal', 'warning', 'critical', 'over'])
  assert.equal(at(150).progress, 0.5)
  assert.deepEqual([at(310).text, at(310, { overrun: true }).text], ['00:00', '−00:10'])
  assert.deepEqual([formatTimerAs(5 * MINUTE, 'short'), formatTimerAs(5 * MINUTE, 'hours'), formatTimerAs(65 * MINUTE, 'hours')], ['5:00', '00:05:00', '01:05:00'])
})

test('un ordre du culte collé devient un programme', () => {
  assert.deepEqual(
    parseTimerProgram('10:00 Accueil\n10h15 - Louange\n1. Prédication – 35 min\n- Lecture Psaume 23\nSainte cène (1h05)\nAnnonces : 5\n11:50-12:00 Bénédiction\n').map(({ label, minutes }) => [label, minutes]),
    [['Accueil', 15], ['Louange', 10], ['Prédication', 35], ['Lecture Psaume 23', 10], ['Sainte cène', 65], ['Annonces', 5], ['Bénédiction', 10]],
  )
})

test('un programme enregistré se relit, comme un .ldsch', () => {
  const program = { steps: [{ label: 'Louange', minutes: 20 }], idealEnd: '12:00', autoNext: true }
  assert.deepEqual(readTimerProgram(writeTimerProgram(program)), program)
  const ldsch = { format: 'lyricdisplay-schedule', items: [{ label: 'Prière', durationMs: 90_000 }, { title: 'Parole', timed: false }], idealEndTime: 'midi' }
  assert.deepEqual(readTimerProgram(JSON.stringify(ldsch)), { steps: [{ label: 'Prière', minutes: 2 }, { label: 'Parole', minutes: 10 }], idealEnd: null })
  for (const bad of ['{', 'null', '{"format":"autre","items":[{"label":"x"}]}', '{"items":[]}']) assert.throws(() => readTimerProgram(bad), /pas un programme/)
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

test('le minuteur prend un écran, puis lui rend sa place au premier envoi', async () => {
  await server.call('PATCH', '/api/timer', { display: 'hidden' })
  await server.call('POST', '/api/display', { ref: 'Jean 3:16', translation: 'LSG' })
  await start()
  await server.call('PATCH', '/api/timer', { onAir: ['main', 'stream'] })
  assert.deepEqual([(await live()).timer.mode, (await live('stream')).timer.mode], ['board', 'board'])
  await server.call('POST', '/api/display', { ref: 'Jean 3:17', translation: 'LSG', stageIds: ['stream'] })
  assert.deepEqual([(await live()).timer?.mode, (await live('stream')).timer?.mode], ['board', undefined])
  assert.deepEqual((await server.call('GET', '/api/timer')).body.timer.onAir, ['main'])
  // Retiré, l'écran retrouve ce qu'il montrait.
  await server.call('PATCH', '/api/timer', { onAir: [] })
  assert.equal((await live()).verses[0].text, 'Verset 16')
  await server.call('PATCH', '/api/timer', { onAir: ['main'] })
  await server.call('POST', '/api/reset', {})
  assert.deepEqual((await server.call('GET', '/api/timer')).body.timer.onAir, [])
  assert.equal((await live()).timer, undefined)
})

test('l’horloge suit les réglages du minuteur, et le programme avance seul', async () => {
  const { stage } = (await server.call('POST', '/api/stages', { name: 'Horloge', role: 'horloge' })).body
  const idle = (await live(stage.id)).timer
  assert.deepEqual([idle.mode, idle.run], ['board', null])
  const look = { ...DEFAULT_TIMER_LOOK, color: '#00ff00' }
  await server.call('PATCH', '/api/timer', { look, autoNext: true, steps: [{ id: 'a', label: 'Un', minutes: 1 }, { id: 'b', label: 'Deux', minutes: 1 }] })
  await server.call('POST', '/api/timer', { type: 'next-step' })
  await server.call('POST', '/api/timer', { type: 'flash' })
  const board = (await live(stage.id)).timer
  assert.deepEqual([board.look.color, board.next, board.flashAt > 0], ['#00ff00', 'Deux', true])
  await server.call('POST', '/api/timer', { type: 'adjust', minutes: -1 })
  await new Promise((resolve) => setTimeout(resolve, 60))
  assert.equal((await server.call('GET', '/api/timer')).body.timer.run.label, 'Deux')
  assert.equal((await server.call('PATCH', '/api/timer', { look: { ...look, color: 'rouge' } })).status, 400)
})
