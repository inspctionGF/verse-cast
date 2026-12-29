import assert from 'node:assert/strict'
import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { ZipFile } from 'yazl'
import { createCanvasElement, planService, serviceToTimerSteps } from '@verse-cast/shared'
import { startTestServer } from './harness.js'

const server = await startTestServer()
after(() => server.close())

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(2000, 7)])
const BINARY = { 'content-type': 'application/octet-stream' }
const verse = (reference: string, note?: string) => ({ reference, translation: 'LSG', note })
const agendaCount = async () => (await server.call('GET', '/api/agendas')).body.agendas.length as number
const save = async (name: string, items: object[], description?: string) =>
  (await server.call('POST', '/api/agendas', { name, items, description })).body.agenda
const customThemes = async () =>
  (await server.call('GET', '/api/themes')).body.presets.filter((preset: { id: string }) => preset.id.startsWith('custom-'))

async function send(payload: Buffer) {
  const response = await server.inject({ method: 'POST', url: '/api/services/open', payload, headers: BINARY })
  return { status: response.statusCode, body: response.json() }
}

async function archive(manifest: object | null, files: Record<string, Buffer> = {}): Promise<Buffer> {
  const zip = new ZipFile()
  if (manifest) zip.addBuffer(Buffer.from(JSON.stringify(manifest)), 'service.json')
  for (const [name, content] of Object.entries(files)) zip.addBuffer(content, name)
  zip.end()
  const chunks: Buffer[] = []
  for await (const chunk of zip.outputStream) chunks.push(chunk as Buffer)
  return Buffer.concat(chunks)
}

test('importer un agenda du même nom en fait une copie, sans toucher à l’original', async () => {
  const original = await save('Dimanche', [verse('Jean 3:16'), verse('Jean 3:17')])
  const { agenda } = (await server.call('POST', '/api/agendas/import', { name: 'dimanche', items: [verse('Jean 3:18')] })).body
  assert.notEqual(agenda.id, original.id)
  assert.equal(agenda.name, 'dimanche (copie)')
  assert.equal((await server.call('GET', `/api/agendas/${original.id}`)).body.agenda.items.length, 2)
})

test('un identifiant piégé n’écrit, ne lit et ne supprime rien hors du dossier des agendas', async () => {
  const outside = dirname(process.env.AGENDAS_PATH!)
  const { agenda } = (await server.call('POST', '/api/agendas/import', { id: '../evade', name: 'Piège', items: [] })).body
  assert.match(agenda.id, /^agenda-/)
  assert.ok(!existsSync(join(outside, 'evade.json')))
  writeFileSync(join(outside, 'secret.json'), JSON.stringify({ name: 'Secret', items: [] }))
  assert.equal((await server.call('GET', '/api/agendas/..%2Fsecret')).status, 404)
  assert.equal((await server.call('DELETE', '/api/agendas/..%2Fsecret')).status, 404)
  assert.ok(existsSync(join(outside, 'secret.json')))
})

test('les notes suivent les éléments dans le déroulé, et la note d’un agenda se vide', async () => {
  const agenda = await save('Notes', [verse('Jean 3:16', 'Lire debout')], 'Prévoir le micro')
  const { queue } = (await server.call('POST', `/api/agendas/${agenda.id}/load`)).body
  assert.equal(queue[0].note, 'Lire debout')
  const updated = await server.call('PUT', `/api/agendas/${agenda.id}`, { description: '' })
  assert.equal(updated.body.agenda.description, undefined)
})

test('un verset se répète dans le déroulé seulement si on le demande', async () => {
  await server.call('DELETE', '/api/queue')
  const item = { ref: 'Jean 3:16', translation: 'LSG' }
  await server.call('POST', '/api/queue', item)
  assert.equal((await server.call('POST', '/api/queue', item)).status, 409)
  assert.equal((await server.call('POST', '/api/queue', { ...item, repeat: true })).body.queue.length, 2)
})

test('un service .vsct emporte chants, thème et médias, et se rouvre complet ailleurs', async () => {
  const { url } = (await server.inject({ method: 'POST', url: '/api/assets/file?name=Croix.png', payload: PNG, headers: BINARY })).json()
  const { activeTheme } = (await server.call('GET', '/api/themes')).body
  const motion = { obs: { in: { effect: { type: 'wipe', side: 'top' }, duration: 640, delay: 80, easing: { type: 'bounce' } }, out: null } }
  const animated = { background: { type: 'none' }, elements: [{ ...createCanvasElement({ id: 'cadre' }), motion }], motion: { obs: { enabled: true, change: null } } }
  const theme = { ...activeTheme, backgroundImage: url, customCss: 'body{}', canvas: animated }
  const saved = await server.call('POST', '/api/themes', { name: 'Pâques', theme })
  assert.equal(saved.status, 200)
  const [preset] = await customThemes()
  const [stage] = (await server.call('GET', '/api/stages')).body.registry.stages
  assert.equal((await server.call('PATCH', `/api/stages/${stage.id}`, { themeId: preset.id })).status, 200)
  const { song } = (await server.call('POST', '/api/songs', { title: 'Alléluia', lyrics: 'Alléluia\nGloire' })).body
  const agenda = await save('Pâques : 9h/11h', [verse('Jean 3:16', 'Debout'), { reference: 'Alléluia', song: { id: song.id, slide: 0 } }])

  const info = await server.call('GET', `/api/agendas/${agenda.id}/file-info`)
  assert.deepEqual(info.body, { mediaCount: 1, mediaBytes: PNG.length })
  const download = await server.inject({ method: 'GET', url: `/api/agendas/${agenda.id}/file` })
  assert.match(String(download.headers['content-disposition']), /P%C3%A2ques%209h%2011h\.vsct$/)
  const file = download.rawPayload

  // L'autre ordinateur : rien de tout cela n'y existe.
  await server.call('DELETE', `/api/agendas/${agenda.id}`)
  await server.call('DELETE', `/api/songs/${song.id}`)
  await server.call('DELETE', `/api/themes/${preset.id}`)
  await server.call('DELETE', '/api/assets', {})
  assert.equal((await customThemes()).length, 0)

  const before = await agendaCount()
  const { status, body: preview } = await send(file)
  assert.equal(status, 200)
  assert.deepEqual(
    [preview.name, preview.itemCount, preview.newSongs, preview.newThemes, preview.mediaBytes, preview.existing],
    ['Pâques : 9h/11h', 2, 1, ['Pâques'], PNG.length, null],
  )
  assert.equal(await agendaCount(), before, 'le résumé n’ajoute rien')

  const opened = (await server.call('POST', `/api/services/open/${preview.token}`, { mode: 'copy' })).body.agenda
  assert.equal(opened.items[0].note, 'Debout')
  assert.equal((await server.call('GET', `/api/agendas/${opened.id}`)).body.missingSongs.length, 0)
  const [restored] = await customThemes()
  assert.notEqual(restored.theme.backgroundImage, url)
  assert.equal(restored.theme.customCss, undefined)
  assert.deepEqual(restored.theme.canvas, animated)
  assert.ok((await server.inject({ method: 'GET', url: restored.theme.backgroundImage })).rawPayload.equals(PNG))
  assert.equal((await server.call('POST', `/api/services/open/${preview.token}`, { mode: 'copy' })).status, 400)

  // Une seconde ouverture remplace l'agenda sans dupliquer le reste.
  const uploads = readdirSync(process.env.ASSETS_PATH!).length
  const again = (await send(file)).body
  assert.equal(again.existing.id, opened.id)
  const count = await agendaCount()
  await server.call('POST', `/api/services/open/${again.token}`, { mode: 'replace' })
  assert.equal(await agendaCount(), count)
  assert.equal((await customThemes()).length, 1)
  assert.equal(readdirSync(process.env.ASSETS_PATH!).length, uploads)
})

test('un ancien agenda .json s’ouvre comme un service, et une traduction absente est signalée', async () => {
  const { body } = await send(Buffer.from(JSON.stringify({ name: 'Ancien', items: [{ reference: 'Jean 3:16', translation: 'ABC' }] })))
  assert.deepEqual([body.name, body.missingTranslations], ['Ancien', ['ABC']])
  await server.call('DELETE', `/api/services/open/${body.token}`)
  assert.equal((await server.call('POST', `/api/services/open/${body.token}`, { mode: 'copy' })).status, 400)
})

test('un fichier étranger, abîmé, incomplet ou trop récent est refusé clairement', async () => {
  const base = { format: 'versecast-service', version: 1, agenda: { name: 'X', items: [] } }
  const good = await archive(base)
  assert.equal((await send(good)).status, 200)
  const media = [{ file: 'medias/1.png', url: '/uploads/a.png', name: 'a' }]
  for (const payload of [
    Buffer.from('bonjour'),
    good.subarray(0, good.length - 40),
    await archive(null, { 'autre.txt': Buffer.from('x') }),
    await archive({ ...base, media }),
    await archive({ ...base, media: [{ ...media[0], url: '/uploads/../settings.json' }] }),
  ]) {
    assert.equal((await send(payload)).status, 400)
  }
  assert.match((await send(await archive({ ...base, version: 9 }))).body.error, /plus récente/)
})

const liveState = async () => (await server.call('GET', '/api/stages')).body.states[0]
const upload = async (name: string) =>
  (await server.inject({ method: 'POST', url: `/api/assets/file?name=${name}`, payload: Buffer.concat([PNG, Buffer.from(name)]), headers: BINARY })).json().url as string

test('un service structuré garde ses parties, durées et horaires, et n’envoie au Direct que ce qui se projette', async () => {
  const items = [
    { kind: 'section', reference: 'Accueil' },
    { reference: 'Annonce', card: { title: 'Repas', text: 'Dimanche\nà midi' }, minutes: 3 },
    { kind: 'step', reference: 'Prière', minutes: 5 },
    { kind: 'section', reference: 'Message' },
    { ...verse('Jean 3:16', 'Debout'), minutes: 2 },
  ]
  const saved = (await server.call('POST', '/api/agendas', { name: 'Structuré', items, startsAt: '10:00' })).body.agenda
  assert.deepEqual([saved.startsAt, saved.items[1].reference, saved.items[2].minutes], ['10:00', 'Repas', 5])
  assert.equal(new Set(saved.items.map((item: { id: string }) => item.id)).size, 5)
  const { queue } = (await server.call('POST', `/api/agendas/${saved.id}/load`)).body
  assert.deepEqual(
    queue.map((item: { reference: string; section: string }) => [item.reference, item.section]),
    [['Repas', 'Accueil'], ['Jean 3:16', 'Message']],
  )
  assert.equal((await server.call('PUT', `/api/agendas/${saved.id}`, { startsAt: '' })).body.agenda.startsAt, undefined)

  const { readSession } = await import('../src/session/store.js')
  const [stored, next] = readSession().queue
  assert.deepEqual([stored!.card?.text, stored!.section, next!.note], ['Dimanche\nà midi', 'Accueil', 'Debout'])

  await server.call('POST', '/api/queue/next', {})
  const state = await liveState()
  assert.deepEqual([state.verses[0].reference, state.verses[0].text, state.verses[0].card.title], ['Repas', 'Dimanche\nà midi', 'Repas'])
})

test('un média occupe l’écran, reste protégé tant qu’un service l’utilise, et son absence est signalée', async () => {
  const url = await upload('affiche.png')
  const card = { title: 'Affiche', text: '', media: { url, fit: 'contain' } }
  const { agenda } = (await server.call('POST', '/api/agendas', { name: 'Média', items: [{ reference: 'x', card }] })).body
  await server.call('POST', '/api/display', { card })
  const state = await liveState()
  assert.equal(state.verses[0].card.media.url, url)
  assert.equal(state.verses[0].text, '')
  await server.call('POST', '/api/display', { ref: 'Jean 3:16', translation: 'LSG' })
  assert.equal((await liveState()).verses[0].card, undefined)

  await server.call('DELETE', '/api/assets', { urls: [url] })
  assert.ok(existsSync(join(process.env.ASSETS_PATH!, url.split('/').at(-1)!)))
  const broken = { title: 'Perdu', text: '', media: { url: '/uploads/absent.png', fit: 'cover' } }
  const { problems } = (await server.call('PUT', `/api/agendas/${agenda.id}`, { items: [{ id: 'a', reference: 'x', card: broken }] })).body
  assert.match(problems.a, /Perdu/)
  assert.equal((await server.call('POST', '/api/display', { card: broken })).status, 404)
  assert.equal((await server.call('POST', '/api/display', { card: { ...card, media: { url: 'https://ailleurs/x.png' } } })).body.states[0].verses[0].card.media, undefined)
})

test('le fichier .vsct emporte les médias du service et les retrouve à l’arrivée', async () => {
  const url = await upload('photo.png')
  const agenda = await save('Avec photo', [{ reference: 'x', card: { title: 'Photo', text: '', media: { url, fit: 'cover' } } }])
  const file = (await server.inject({ method: 'GET', url: `/api/agendas/${agenda.id}/file` })).rawPayload
  await server.call('DELETE', `/api/agendas/${agenda.id}`)
  await server.call('DELETE', '/api/queue')
  await server.call('DELETE', '/api/history')
  await server.call('DELETE', '/api/assets', { urls: [url] })
  const { body } = await send(file)
  assert.equal(body.mediaCount >= 1, true)
  const opened = (await server.call('POST', `/api/services/open/${body.token}`, { mode: 'copy' })).body.agenda
  assert.notEqual(opened.items[0].card.media.url, url)
  assert.equal((await server.call('GET', opened.items[0].card.media.url).catch(() => ({ status: 200 }))).status, 200)
  assert.deepEqual((await server.call('GET', `/api/agendas/${opened.id}`)).body.problems, {})
})

test('ce qui est passé reste visible, et les changements du Direct se reportent dans le service', async () => {
  const step = (reference: string) => ({ kind: 'step', reference, minutes: 5 })
  const part = (reference: string) => ({ kind: 'section', reference })
  const saved = await save('Report', [part('A'), verse('Jean 3:16', 'Debout'), verse('Jean 3:17'), step('Prière'), part('B'), verse('Jean 3:18'), step('Fin')])
  await server.call('POST', `/api/agendas/${saved.id}/load`)
  await server.call('POST', '/api/queue/next', {})
  const { readSession } = await import('../src/session/store.js')
  assert.deepEqual(readSession().played.map((item) => item.reference), ['Jean 3:16'])

  // Au Direct : 17 retiré, 19 ajouté. Pendant ce temps, 20 entre dans le service.
  const { queue } = (await server.call('GET', '/api/queue')).body
  await server.call('DELETE', `/api/queue/${queue[0].id}`)
  await server.call('POST', '/api/queue', { ref: 'Jean 3:19', translation: 'LSG' })
  await server.call('PUT', `/api/agendas/${saved.id}`, { items: [...saved.items, verse('Jean 3:20')] })
  const { agenda } = (await server.call('POST', '/api/session/service')).body
  assert.deepEqual(
    agenda.items.map((item: { reference: string }) => item.reference),
    ['A', 'Jean 3:16', 'Prière', 'B', 'Jean 3:18', 'Jean 3:19', 'Fin', 'Jean 3:20'],
  )
  assert.equal(agenda.items[1].note, 'Debout')

  await server.call('DELETE', '/api/queue')
  assert.equal((await server.call('POST', '/api/session/service')).status, 404)
})

test('les horaires et les étapes du Minuteur suivent les durées', () => {
  const items = [
    { id: 'a', kind: 'section' as const, reference: 'Louange', translation: '', dual: false },
    { id: 'b', reference: 'Chant', translation: '', dual: false, minutes: 25 },
    { id: 'c', kind: 'step' as const, reference: 'Message', translation: '', dual: false, minutes: 50 },
  ]
  const plan = planService({ items, startsAt: '23:30' })
  assert.deepEqual([plan.total, plan.endsAt, plan.rows[2]!.at, plan.rows[0]!.sectionMinutes], [75, '00:45', '23:55', 75])
  assert.deepEqual(serviceToTimerSteps({ items }).map((step) => step.label), ['Chant', 'Message'])
  const many = Array.from({ length: 40 }, (_, index) => ({ ...items[1]!, id: `n${index}`, minutes: 1 }))
  assert.deepEqual(serviceToTimerSteps({ items: [items[0]!, ...many] }), [{ id: 'a', label: 'Louange', minutes: 40 }])
})
