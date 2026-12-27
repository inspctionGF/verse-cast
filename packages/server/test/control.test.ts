import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createSocket } from 'node:dgram'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, beforeEach, test } from 'node:test'
import { deflateRawSync } from 'node:zlib'
import Database from 'better-sqlite3'
import { WebSocketServer } from 'ws'
import { COMPANION_TOKEN_HEADER, findSectionSlide, parseSongFile, readPptx, slideStarts } from '@verse-cast/shared'
import { oscToCommand, parseOsc } from '../src/control/osc.js'
import { startTestServer } from './harness.js'

let server: Awaited<ReturnType<typeof startTestServer>>
let id: string
const LYRICS = '[Couplet 1]\nUn\n\nDeux\n\n[Refrain]\nGloire\n\n[Couplet 2]\nTrois'

before(async () => {
  server = await startTestServer()
  id = (await server.call('POST', '/api/songs', { title: 'Essai', lyrics: LYRICS })).body.song.id
})
after(() => server.close())
beforeEach(async () => {
  await server.call('DELETE', '/api/autoplay')
  await server.call('DELETE', '/api/queue')
  await server.call('POST', '/api/reset', {})
})

const live = async (stage = 'main') => (await server.call('GET', `/api/monitor/state?stage=${stage}`)).body.state
const text = async (stage = 'main') => (await live(stage)).verses[0]?.text
const command = (type: string, value?: unknown) => server.call('POST', '/api/command', { type, value })
const sendSong = (slide = 0, stageIds?: string[]) => server.call('POST', '/api/display', { song: { id, slide }, stageIds })
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

test('suivant et précédent parcourent le chant, puis le déroulé', async () => {
  await sendSong(2)
  await server.call('POST', '/api/queue', { ref: 'Jean 3:16', translation: 'LSG' })
  await command('next')
  assert.equal(await text(), 'Trois')
  await command('next')
  assert.equal(await text(), 'Verset 16')
  await command('next')
  assert.equal(await text(), 'Verset 17')
  await command('previous')
  assert.equal(await text(), 'Verset 16')
  await sendSong(0)
  assert.equal((await command('previous')).status, 409)
  assert.equal(await text(), 'Un')
})

test('une commande reste sur les écrans où le chant est affiché', async () => {
  await server.call('POST', '/api/display', { ref: 'Jean 3:16', translation: 'LSG' })
  await sendSong(0, ['stream'])
  await command('next')
  assert.deepEqual([await text(), await text('stream')], ['Verset 16', 'Deux'])
})

test('saut de partie : début de section, puis retour au début du chant', async () => {
  const labels = ['Couplet 1 (1/2)', 'Couplet 1 (2/2)', 'Pré-refrain', 'Chœur', 'Couplet 2', 'Pont']
  assert.deepEqual(
    [findSectionSlide(labels, 'couplet', 0), findSectionSlide(labels, 'refrain', 0), findSectionSlide(labels, 'couplet', 4), findSectionSlide(labels, 'prerefrain', 5), findSectionSlide(labels, 'intro', 0)],
    [4, 3, 0, 2, -1],
  )
  await sendSong(0)
  await command('section', 'refrain')
  assert.equal(await text(), 'Gloire')
  await command('slide', 1)
  assert.equal(await text(), 'Un')
  assert.equal((await command('section', 'pont')).status, 409)
})

test('défilement : avance, attend pendant l’écran noir et s’arrête sur un autre contenu', async () => {
  const start = (extra = {}) => server.call('POST', '/api/autoplay', { songId: id, mode: 'interval', seconds: 1, ...extra })
  const { autoplay } = (await start()).body
  assert.ok(autoplay.nextAt > Date.now())
  assert.equal(await text(), 'Un')
  await wait(1150)
  assert.equal(await text(), 'Deux')
  await command('black')
  await wait(1150)
  await command('black')
  assert.equal(await text(), 'Deux')
  await wait(1150)
  assert.equal(await text(), 'Gloire')
  await server.call('POST', '/api/display', { ref: 'Jean 3:16', translation: 'LSG' })
  await wait(1150)
  assert.equal(await text(), 'Verset 16')
  assert.equal((await start({ songId: 'absent' })).status, 404)
})

test('le minutage LRC suit les paroles, même redécoupées', () => {
  const song = parseSongFile('Chant.lrc', '[00:05.00]Un\n[00:09.50]Deux\n[00:12.00]\n[00:15.00]Un\n[00:20.00]Fin')
  assert.deepEqual(slideStarts([{ text: 'Un\nDeux' }, { text: 'Un !\nFin' }], song.timings!), [5, 15])
  assert.deepEqual(slideStarts([{ text: 'Un' }, { text: 'Ajout' }, { text: 'Fin' }], song.timings!), [5, null, 20])
})

test('modifier un chant garde son minutage', async () => {
  const { imported } = (await server.call('POST', '/api/songs/import', { files: [{ filename: 'T.lrc', content: '[00:01.00]Do\n[00:03.00]Ré' }] })).body
  const { song } = (await server.call('PUT', `/api/songs/${imported[0].id}`, { title: 'T', lyrics: 'Do' })).body
  assert.equal(song.timings.length, 2)
  assert.equal((await server.call('GET', `/api/songs/${song.id}`)).body.song.timings[1].at, 3)
})

// --- OSC ---------------------------------------------------------------------------------------

const pad = (value: string) => Buffer.from(value + '\0'.repeat(4 - (value.length % 4)))
const osc = (address: string, tags = '', ...args: Buffer[]) => Buffer.concat([pad(address), pad(`,${tags}`), ...args])
const float = (value: number) => {
  const buffer = Buffer.alloc(4)
  buffer.writeFloatBE(value)
  return buffer
}

test('OSC : messages, lots et relâchement de bouton', () => {
  const read = (packet: Buffer) => parseOsc(packet).map(oscToCommand)
  assert.deepEqual(read(osc('/versecast/suivant')), [{ type: 'next' }])
  assert.deepEqual(read(osc('/versecast/suivant', 'f', float(0))), [null])
  assert.deepEqual(read(osc('/versecast/diapositive', 'f', float(3))), [{ type: 'slide', value: 3 }])
  assert.deepEqual(read(osc('/versecast/partie', 's', pad('refrain'))), [{ type: 'section', value: 'refrain' }])
  const inner = osc('/versecast/noir')
  const size = Buffer.alloc(4)
  size.writeInt32BE(inner.length)
  assert.deepEqual(read(Buffer.concat([pad('#bundle'), Buffer.alloc(8), size, inner])), [{ type: 'black' }])
  assert.deepEqual([...read(Buffer.from('abîmé')), ...read(osc('/autre/suivant'))], [null])
})

test('OSC : le port s’ouvre, commande l’antenne, et un port pris est expliqué', async () => {
  const taken = createSocket('udp4')
  await new Promise<void>((resolve) => taken.bind(0, resolve))
  const busy = (await server.call('PUT', '/api/osc', { enabled: true, port: taken.address().port })).body
  assert.match(busy.error, /déjà pris/)
  const { port } = taken.address()
  await new Promise<void>((resolve) => taken.close(() => resolve()))

  assert.equal((await server.call('PUT', '/api/osc', { enabled: true, port })).body.error, null)
  await sendSong(0)
  const client = createSocket('udp4')
  await new Promise((resolve) => client.send(osc('/versecast/suivant'), port, '127.0.0.1', resolve))
  await wait(150)
  client.close()
  assert.equal(await text(), 'Deux')
  assert.equal((await server.call('GET', '/api/osc')).body.lastAddress, '/versecast/suivant')
  await server.call('PUT', '/api/osc', { enabled: false, port })
})

// --- OBS ---------------------------------------------------------------------------------------

/** Imite obs-websocket 5, mot de passe compris. */
async function fakeObs(password: string) {
  const http: Server = createServer()
  const sockets = new WebSocketServer({ server: http })
  const inputs = new Map<string, Record<string, unknown>>()
  const calls: string[] = []
  const hash = (value: string) => createHash('sha256').update(value).digest('base64')
  sockets.on('connection', (socket) => {
    socket.send(JSON.stringify({ op: 0, d: { rpcVersion: 1, authentication: { challenge: 'defi', salt: 'sel' } } }))
    socket.on('message', (raw) => {
      const { op, d } = JSON.parse(String(raw))
      if (op === 1) {
        if (d.authentication === hash(hash(`${password}sel`) + 'defi')) socket.send(JSON.stringify({ op: 2, d: {} }))
        else socket.close(4009)
        return
      }
      calls.push(d.requestType)
      const answers: Record<string, () => object | null> = {
        GetSceneList: () => ({ currentProgramSceneName: 'Culte', scenes: [{ sceneName: 'Fin' }, { sceneName: 'Culte' }] }),
        GetVideoSettings: () => ({ baseWidth: 1280, baseHeight: 720 }),
        GetInputList: () => ({ inputs: [...inputs].map(([inputName]) => ({ inputName, inputKind: 'browser_source' })) }),
        CreateInput: () => (inputs.set(d.requestData.inputName, d.requestData.inputSettings), { sceneItemId: 4 }),
        SetInputSettings: () => (inputs.set(d.requestData.inputName, d.requestData.inputSettings), {}),
        GetSceneItemId: () => (d.requestData.sceneName === 'Culte' ? { sceneItemId: 4 } : null),
        CreateSceneItem: () => ({ sceneItemId: 5 }),
        SetSceneItemTransform: () => ({}),
        SetSceneItemLocked: () => ({}),
      }
      const responseData = answers[d.requestType]!()
      socket.send(JSON.stringify({ op: 7, d: { requestType: d.requestType, requestId: d.requestId, requestStatus: responseData ? { result: true, code: 100 } : { result: false, code: 600 }, responseData } }))
    })
  })
  await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve))
  return { port: (http.address() as AddressInfo).port, inputs, calls, close: () => (sockets.close(), http.close()) }
}

test('OBS : la source est créée une fois, puis seulement mise à jour', async () => {
  const obs = await fakeObs('secret')
  try {
    const where = { host: '127.0.0.1', port: obs.port }
    assert.match((await server.call('POST', '/api/obs/scenes', { ...where, password: 'faux' })).body.error, /Mot de passe/)
    const scenes = (await server.call('POST', '/api/obs/scenes', { ...where, password: 'secret' })).body
    assert.deepEqual([scenes.scenes, scenes.current, scenes.width], [['Culte', 'Fin'], 'Culte', 1280])

    const source = { ...where, name: 'VerseCast', url: 'http://127.0.0.1/output/', width: 1920, height: 1080 }
    const save = async (scene: string, url = source.url) => (await server.call('POST', '/api/obs/source', { ...source, scene, url })).body.result
    assert.equal(await save('Culte'), 'created')
    assert.equal(obs.calls.includes('SetSceneItemLocked'), false)
    obs.calls.length = 0
    assert.equal(await save('Culte', 'http://127.0.0.1/output/?stage=b'), 'updated')
    assert.equal(obs.calls.includes('SetSceneItemTransform'), false)
    assert.equal(obs.inputs.get('VerseCast')!.url, 'http://127.0.0.1/output/?stage=b')
    await server.call('POST', '/api/obs/source', { ...source, name: 'Verrou', scene: 'Culte', fps: 60, fit: 'stretch', locked: true })
    assert.deepEqual([obs.inputs.get('Verrou')!.fps, obs.calls.includes('SetSceneItemLocked')], [60, true])
    await save('Fin')
    assert.ok(obs.calls.includes('CreateSceneItem'))
    assert.deepEqual((await server.call('GET', '/api/obs')).body, { ...where, hasPassword: true })
  } finally {
    obs.close()
  }
  assert.match((await server.call('POST', '/api/obs/scenes', { host: '127.0.0.1', port: 1, password: '' })).body.error, /Connexion à OBS impossible/)
})

// --- PowerPoint et EasyWorship -----------------------------------------------------------------

function zip(files: Record<string, string>): ArrayBuffer {
  const parts: Buffer[] = []
  const directory: Buffer[] = []
  let offset = 0
  for (const [name, content] of Object.entries(files)) {
    const data = deflateRawSync(Buffer.from(content))
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50)
    local.writeUInt16LE(name.length, 26)
    const entry = Buffer.alloc(46)
    entry.writeUInt32LE(0x02014b50)
    entry.writeUInt16LE(8, 10)
    entry.writeUInt32LE(data.length, 20)
    entry.writeUInt16LE(name.length, 28)
    entry.writeUInt32LE(offset, 42)
    parts.push(local, Buffer.from(name), data)
    directory.push(entry, Buffer.from(name))
    offset += 30 + name.length + data.length
  }
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(Object.keys(files).length, 10)
  end.writeUInt32LE(offset, 16)
  return new Uint8Array(Buffer.concat([...parts, ...directory, end])).buffer
}

test('PowerPoint : ordre réel, titre répété et pied de page écartés, diapositive masquée ignorée', async () => {
  const shape = (lines: string[], type = '') => `<p:sp><p:nvPr>${type ? `<p:ph type="${type}"/>` : ''}</p:nvPr><a:bodyPr/><a:p><a:pPr/>${lines.map((line) => `<a:r><a:t>${line}</a:t></a:r>`).join('<a:br/>')}</a:p></p:sp>`
  const slide = (body: string, attributes = '') => `<p:sld xmlns:p="x"${attributes}>${shape(['Mon chant'], 'title')}${body}${shape(['3'], 'sldNum')}</p:sld>`
  const content = await readPptx(
    zip({
      'ppt/presentation.xml': '<p:sldIdLst><p:sldId id="1" r:id="rId9"/><p:sldId id="2" r:id="rId8"/><p:sldId id="3" r:id="rId7"/></p:sldIdLst>',
      'ppt/_rels/presentation.xml.rels': '<Relationship Id="rId8" Target="slides/slide1.xml"/><Relationship Target="slides/slide2.xml" Id="rId9"/><Relationship Id="rId7" Target="slides/slide3.xml"/>',
      'ppt/slides/slide1.xml': slide(shape(['Refrain', 'Gloire &amp; paix', '[bis]'])),
      'ppt/slides/slide2.xml': slide(shape(['L&#233;gende', 'deux'])),
      'ppt/slides/slide3.xml': slide(shape(['masquée']), ' show="0"'),
    }),
  )
  const { imported } = (await server.call('POST', '/api/songs/import', { files: [{ filename: 'Mon chant.pptx', content }] })).body
  assert.deepEqual([imported[0].title, imported[0].lyrics], ['Mon chant', 'Légende\ndeux\n\n[Refrain]\nGloire & paix\n\\[bis]'])
  await assert.rejects(readPptx(new ArrayBuffer(40)), /illisible/)
})

test('EasyWorship : titres, crédits et diapositives sont repris', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ew-'))
  const files = [join(dir, 'Songs.db'), join(dir, 'SongWords.db')] as const
  const songs = new Database(files[0])
  // EasyWorship déclare des classements inconnus de SQLite : la table doit rester lisible.
  songs.exec('CREATE TABLE song (rowid INTEGER PRIMARY KEY, title TEXT, author TEXT, copyright TEXT, reference_number TEXT)')
  songs.prepare('INSERT INTO song VALUES (7, ?, ?, ?, ?)').run('Grand Dieu', 'C. Boberg', 'Domaine public', '14181')
  songs.prepare('INSERT INTO song VALUES (8, ?, NULL, NULL, NULL)').run('Vide')
  songs.unsafeMode()
  songs.pragma('writable_schema = ON')
  songs.exec("UPDATE sqlite_master SET sql = replace(sql, 'title TEXT', 'title TEXT COLLATE UTF8_U_CI')")
  songs.close()
  const words = new Database(files[1])
  words.exec('CREATE TABLE word (rowid INTEGER PRIMARY KEY, song_id INTEGER, words TEXT)')
  words.prepare('INSERT INTO word VALUES (1, 7, ?)').run("{\\rtf1\\ansi{\\fonttbl{\\f0 Arial;}}\\f0 Verse 1\\par Dieu tr\\'e8s haut\\par quand je vois\\par\\par Chorus\\par Mon \\'e2me chante\\par}")
  words.close()

  const [a, b] = files.map((file) => readFileSync(file)) as [Buffer, Buffer]
  const response = await server.inject({ method: 'POST', url: `/api/songs/easyworship?songs=${a.length}`, payload: Buffer.concat([a, b]), headers: { 'content-type': 'application/octet-stream' } })
  const { imported, errors } = response.json()
  assert.deepEqual([imported.length, errors.length], [1, 1])
  assert.deepEqual([imported[0].author, imported[0].ccli, imported[0].lyrics], ['C. Boberg', '14181', 'Verse 1\nDieu très haut\nquand je vois\n\nChorus\nMon âme chante'])
  const swapped = await server.inject({ method: 'POST', url: `/api/songs/easyworship?songs=${b.length}`, payload: Buffer.concat([b, a]), headers: { 'content-type': 'application/octet-stream' } })
  assert.equal(swapped.statusCode, 400)
  rmSync(dir, { recursive: true, force: true })
})

// --- Téléphone et vérification -----------------------------------------------------------------

test('un chant proposé attend la régie ; le panneau local n’a pas besoin de code', async () => {
  const send = (headers?: Record<string, string>) => server.call('POST', '/api/companion/proposals', { title: 'Nouveau', lyrics: 'La la', from: 'Marie' }, headers)
  assert.equal((await send()).status, 403)
  const { token } = (await server.call('POST', '/api/companion/local', {})).body
  assert.equal((await send({ [COMPANION_TOKEN_HEADER]: token })).status, 200)
  const { proposals } = (await server.call('GET', '/api/songs/proposals')).body
  assert.deepEqual([proposals[0].title, proposals[0].from], ['Nouveau', 'Marie'])
  assert.equal((await server.call('DELETE', `/api/songs/proposals/${proposals[0].id}`)).body.proposals.length, 0)

  const remote = await server.inject({ method: 'POST', url: '/api/companion/local', payload: {}, remoteAddress: '192.168.1.20' })
  assert.equal(remote.statusCode, 403)
})

test('la vérification signale un chant supprimé et une image disparue', async () => {
  const gone = (await server.call('POST', '/api/songs', { title: 'Perdu', lyrics: 'A' })).body.song.id
  await server.call('POST', '/api/queue', { song: { id: gone, slide: 0 } })
  await server.call('POST', '/api/queue', { ref: 'Jean 3:16', translation: 'LSG' })
  await server.call('DELETE', `/api/songs/${gone}`)
  const overlay = { enabled: true, url: '/uploads/absente.png', position: 'center', scale: 20, opacity: 1, blur: 0, marginX: 0, marginY: 0 }
  await server.call('PATCH', '/api/stages/main', { screen: { background: { mode: 'theme', color: '#000000', url: null, opacity: 1 }, alwaysBackground: true, overlay } })
  const report = (await server.call('GET', '/api/readiness')).body
  assert.deepEqual([report.missingItems, report.missingMedia], [['Perdu'], ['absente.png']])
  assert.ok(report.freeMegabytes > 0)
})
