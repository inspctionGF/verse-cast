import assert from 'node:assert/strict'
import { createSocket } from 'node:dgram'
import { after, before, beforeEach, test } from 'node:test'
import { buildCanvasValues, COMPANION_TOKEN_HEADER, DEFAULT_APP_PREFERENCES, DEFAULT_OSC, polishLyrics, songCreditsLine, DEFAULT_THEME } from '@verse-cast/shared'
import { startTestServer } from './harness.js'
import { encodeOsc, parseOsc } from '../src/control/osc.js'
import { retryLocked } from '../src/settings/file.js'

let server: Awaited<ReturnType<typeof startTestServer>>
let id: string
const PHONE = '192.168.1.20'

before(async () => {
  server = await startTestServer()
  id = (await server.call('POST', '/api/songs', { title: 'Essai', ccli: '99', lyrics: 'Un\n\nDeux\n\nTrois' })).body.song.id
})
after(() => server.close())
beforeEach(async () => {
  await server.call('DELETE', '/api/queue')
  await server.call('POST', '/api/reset', {})
})

const setPreferences = (patch: object) => server.call('PATCH', '/api/preferences', patch)
const main = async () => (await server.call('GET', '/api/monitor/state?stage=main')).body.state

test('paroles collées : majuscules et caractères simples, sans toucher aux titres de section', () => {
  const paste = { ...DEFAULT_APP_PREFERENCES.paste, capitalizeNames: true, capitalizeLines: true, plainCharacters: true }
  assert.equal(polishLyrics('[refrain]\n« gloire » à jésus-christ…\nJÉSUS, bondye mwen', paste), '[refrain]\n"Gloire" à Jésus-Christ...\nJÉSUS, Bondye mwen')
  // Un mot plus long qui contient un nom ne change pas.
  assert.equal(polishLyrics('les dieux et le dieu', { ...paste, capitalizeLines: false }), 'les dieux et le Dieu')
  const text = 'l’été — « dieu »'
  assert.equal(polishLyrics(text, DEFAULT_APP_PREFERENCES.paste), text)
})

test('un fichier verrouillé un instant est repris ; une autre erreur remonte aussitôt', () => {
  let calls = 0
  const failing = (code: string, times: number) => () => {
    calls += 1
    if (calls <= times) throw Object.assign(new Error(code), { code })
    return 'lu'
  }
  assert.equal(retryLocked(failing('EBUSY', 2)), 'lu')
  calls = 0
  assert.throws(() => retryLocked(failing('ENOSPC', 9)), /ENOSPC/)
  assert.equal(calls, 1)
  calls = 0
  assert.throws(() => retryLocked(failing('EPERM', 9)), /EPERM/)
})

test('les préférences se gardent et une valeur impossible est refusée', async () => {
  const autoplay = { seconds: 7, loop: true, fromStart: true }
  assert.deepEqual((await setPreferences({ autoplay })).body.preferences.autoplay, autoplay)
  assert.equal((await setPreferences({ autoplay: { ...autoplay, seconds: 0 } })).status, 400)
  const { preferences } = (await server.call('GET', '/api/preferences')).body
  assert.deepEqual([preferences.autoplay, preferences.paste], [autoplay, DEFAULT_APP_PREFERENCES.paste])

  await server.call('POST', '/api/display', { song: { id, slide: 2 } })
  await server.call('POST', '/api/command', { type: 'autoplay' })
  assert.equal((await main()).verses[0].text, 'Un')
  await server.call('POST', '/api/command', { type: 'autoplay' })
  await setPreferences({ autoplay: DEFAULT_APP_PREFERENCES.autoplay })
})

test('la licence CCLI de l’église complète les crédits, sauf si le thème a la sienne', async () => {
  await setPreferences({ ccliLicense: ' 123456 ' })
  await server.call('POST', '/api/display', { song: { id, slide: 0 } })
  const state = await main()
  const theme = (license?: string) => ({ ...DEFAULT_THEME, songCredits: { show: 'always' as const, align: 'center' as const, size: 20, license } })
  assert.match(songCreditsLine(state, theme())!, /CCLI n° 99 · Licence CCLI n° 123456$/)
  assert.match(songCreditsLine(state, theme('777'))!, /Licence CCLI n° 777$/)
  assert.equal(buildCanvasValues(state).licence, 'Licence CCLI n° 123456')
  await setPreferences({ ccliLicense: '' })
})

test('mode protégé : un téléphone parcourt le contenu en cours, rien d’autre', async () => {
  const { pin } = (await server.call('POST', '/api/companion/setup', { enabled: true })).body
  const { token } = (await server.call('POST', '/api/companion/login', { pin })).body
  const call = async (path: string, payload: object, remoteAddress = PHONE) =>
    (await server.inject({ method: 'POST', url: `/api/companion/${path}`, payload, remoteAddress, headers: { [COMPANION_TOKEN_HEADER]: token } })).statusCode
  const verse = (ref: string) => ({ ref, translation: 'LSG' })
  await server.call('POST', '/api/display', verse('Jean 3:16'))
  await setPreferences({ companionLock: true })
  assert.deepEqual([await call('display', verse('Jean 3:18')), await call('clear', {}), await call('reset', {}), await call('flip', {})], [423, 423, 423, 423])
  assert.equal(await call('display', verse('Jean 3:17')), 200)
  assert.equal(await call('display', verse('Jean 3:16')), 200)
  assert.equal(await call('display', { ref: 'Essai', song: { id, slide: 0 } }), 423)
  await server.call('POST', '/api/queue', { song: { id, slide: 0 } })
  assert.equal(await call('queue/next', {}), 200)
  assert.equal(await call('display', { ref: 'Essai', song: { id, slide: 1 } }), 200)
  // Le panneau OBS de l'ordinateur garde toutes ses commandes.
  assert.equal(await call('clear', {}, '127.0.0.1'), 200)
  await setPreferences({ companionLock: false })
  assert.equal(await call('display', verse('Jean 3:18')), 200)
  await server.call('POST', '/api/companion/setup', { enabled: false })
})

test('OSC : limite par seconde et retour de l’état de l’antenne', async () => {
  const [client, probe] = [createSocket('udp4'), createSocket('udp4')]
  await new Promise<void>((resolve) => client.bind(0, '127.0.0.1', resolve))
  await new Promise<void>((resolve) => probe.bind(0, resolve))
  const { port } = probe.address()
  await new Promise<void>((resolve) => probe.close(() => resolve()))
  const received: Array<[string, unknown]> = []
  client.on('message', (packet) => received.push(...parseOsc(packet).map(({ address, args }): [string, unknown] => [address, args[0]])))

  const settings = { ...DEFAULT_OSC, enabled: true, lan: false, port, perSecond: 2, feedback: true, feedbackPort: client.address().port }
  assert.equal((await server.call('PUT', '/api/osc', settings)).body.error, null)
  await server.call('POST', '/api/display', { song: { id, slide: 0 } })
  for (let index = 0; index < 5; index += 1) await new Promise((resolve) => client.send(encodeOsc('/versecast/noir', 1), port, '127.0.0.1', resolve))
  await new Promise((resolve) => setTimeout(resolve, 200))
  // Deux appuis acceptés sur cinq : noir, puis retour.
  assert.equal((await main()).mode, 'verse')
  assert.deepEqual(received.filter(([address]) => address.endsWith('/noir')).map(([, value]) => value), [1, 0])
  assert.ok(received.some(([address, value]) => address.endsWith('/reference') && String(value).startsWith('Essai')))
  await server.call('PUT', '/api/osc', { ...settings, enabled: false })
  client.close()
})

test('le journal retient les actions, leur origine et ce qui passe à l’antenne', async () => {
  await server.call('DELETE', '/api/journal')
  await server.call('POST', '/api/display', { ref: 'Jean 3:16', translation: 'LSG' })
  await server.call('POST', '/api/command', { type: 'black' })
  await server.call('POST', '/api/display', { ref: 'Livre 99:99', translation: 'LSG' })
  const { entries } = (await server.call('GET', '/api/journal')).body
  assert.deepEqual(
    entries.map(({ source, action, detail }: { source: string; action: string; detail?: string }) => [source, action, detail]),
    [['regie', 'Écran noir, ou retour', undefined], ['regie', 'Envoi', 'Jean 3:16']],
  )
})
