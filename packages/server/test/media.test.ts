import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { after, afterEach, before, test } from 'node:test'
import type { MediaItem } from '@verse-cast/shared'
import { startTestServer } from './harness.js'

let server: Awaited<ReturnType<typeof startTestServer>>
const realFetch = globalThis.fetch
before(async () => {
  server = await startTestServer()
})
after(() => server.close())
afterEach(() => {
  globalThis.fetch = realFetch
})

const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(200)])
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200)])
const media = async () => (await server.call('GET', '/api/assets')).body.media as MediaItem[]
const search = (query: string) => server.call('GET', `/api/library/search?${query}`)
const upload = async (name: string, payload: Buffer) => {
  const { statusCode, body } = await server.inject({ method: 'POST', url: `/api/assets/file?name=${encodeURIComponent(name)}`, payload, headers: { 'content-type': 'application/octet-stream' } })
  return { status: statusCode, body: JSON.parse(body) }
}

/** Remplace le réseau : aucune requête réelle ne part pendant les tests. */
function stub(routes: Record<string, () => Response>) {
  const calls: Array<{ url: string; headers: Headers }> = []
  globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
    const url = String(input)
    calls.push({ url, headers: new Headers(init?.headers) })
    const match = Object.keys(routes).find((prefix) => url.startsWith(prefix))
    if (!match) throw new TypeError('fetch failed')
    return routes[match]!()
  }) as typeof fetch
  return calls
}

test('une vidéo importée est reconnue à son contenu, pas à son nom', async () => {
  const good = await upload('Nuages.mp4', MP4)
  assert.equal(good.status, 200)
  const item = (await media()).find((entry) => entry.url === good.body.url)!
  assert.deepEqual([item.name, item.kind, /\.mp4$/.test(item.url)], ['Nuages', 'video', true])
  assert.match((await upload('photo.mp4', JPG)).body.url, /\.jpg$/)

  const bad = await upload('faux.mp4', Buffer.from('<html>erreur</html>'))
  assert.equal(bad.status, 400)
  assert.equal(readdirSync(process.env.ASSETS_PATH!).some((file) => file.endsWith('.partiel')), false)
})

test('Wikimedia : résultats utilisables, puis copie avec son crédit', async () => {
  const page = (pageid: number, info: object) => ({ pageid, index: pageid, title: `File:Lever ${pageid}.jpg`, imageinfo: [{ mime: 'image/jpeg', width: 4000, height: 2000, url: 'https://upload.wikimedia.org/o.jpg', thumburl: 'https://thumb.wikimedia.org/x/500px-o.jpg', descriptionurl: 'https://commons.wikimedia.org/wiki/x', extmetadata: { Artist: { value: '<a href="x">Marie &amp; Jean</a>' } }, ...info }] })
  const calls = stub({
    'https://commons.wikimedia.org/': () => Response.json({ query: { pages: [page(2, {}), page(1, { width: 1000, height: 3000 })] } }),
    'https://thumb.wikimedia.org/x/1920px-o.jpg': () => new Response('absent', { status: 404 }),
    'https://upload.wikimedia.org/': () => new Response(JPG),
  })
  const { results } = (await search('source=commons&q=soleil')).body
  assert.deepEqual(results.map((item: { id: string; author: string }) => [item.id, item.author]), [['commons:2', 'Marie & Jean']])
  await search('source=commons&q=Soleil')
  assert.equal(calls.length, 1)
  assert.match(calls[0]!.headers.get('user-agent')!, /^VerseCast/)

  const { url } = (await server.call('POST', '/api/library/import', { id: 'commons:2' })).body
  const saved = (await media()).find((item) => item.url === url)!
  assert.deepEqual([saved.name, saved.credit?.author, saved.credit?.source], ['Lever 2', 'Marie & Jean', 'Wikimedia'])
  assert.equal((await server.call('POST', '/api/library/import', { id: 'commons:999' })).status, 404)
})

test('Wikimedia : la meilleure version vidéo raisonnable est choisie', async () => {
  const file = (height: number) => ({ src: `https://upload.wikimedia.org/${height}.webm`, type: 'video/webm; codecs="vp9"', height })
  const info = { mime: 'video/webm', width: 1280, height: 720, size: 75e6, duration: 60, url: 'https://upload.wikimedia.org/original.webm', thumburl: 'https://thumb.wikimedia.org/500px-v.jpg', descriptionurl: 'https://commons.wikimedia.org/wiki/v', derivatives: [file(240), file(481)], extmetadata: { Artist: { value: 'Unknown authorUnknown author' } } }
  const calls = stub({
    'https://commons.wikimedia.org/': () => Response.json({ query: { pages: [{ pageid: 7, index: 1, title: 'File:Nuages.webm', videoinfo: [info] }] } }),
    'https://upload.wikimedia.org/': () => new Response(Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(100)])),
  })
  const { results } = (await search('source=commons&q=nuages&kind=video')).body
  assert.equal(results[0].author, 'Auteur inconnu')
  assert.match((await server.call('POST', '/api/library/import', { id: 'commons:7' })).body.url, /\.webm$/)
  assert.equal(calls.at(-1)!.url, info.url)
})

test('un site trop occupé est réessayé, et jamais pris pour une absence de résultat', async () => {
  const busy = () => Response.json({ error: { code: 'cirrussearch-too-busy-error' } })
  const calls = stub({ 'https://commons.wikimedia.org/': busy })
  const refused = await search('source=commons&q=neige')
  assert.equal(refused.status, 503)
  assert.match(refused.body.error, /occupé/)
  assert.ok(calls.length > 1)
  stub({ 'https://commons.wikimedia.org/': () => Response.json({ batchcomplete: true }) })
  assert.deepEqual((await search('source=commons&q=neige')).body.results, [])
})

test('Pexels et Pixabay attendent une clé, vérifiée puis jamais renvoyée', async () => {
  assert.equal((await search('source=pexels&q=ciel&kind=video')).status, 400)
  stub({ 'https://api.pexels.com/': () => new Response('', { status: 401 }) })
  assert.equal((await server.call('PUT', '/api/library/key', { source: 'pexels', key: 'mauvaise-cle' })).status, 400)

  const file = (width: number) => ({ file_type: 'video/mp4', width, height: 1, link: `https://videos.pexels.com/${width}.mp4` })
  const calls = stub({
    'https://api.pexels.com/v1/videos/search': () => Response.json({ videos: [{ id: 5, duration: 12, width: 3840, height: 2160, image: 'https://images.pexels.com/5.jpg', url: 'https://www.pexels.com/video/5', user: { name: 'Ana' }, video_files: [file(3840), file(1280), file(1920)] }] }),
    'https://api.pexels.com/v1/search': () => Response.json({ photos: [] }),
    'https://videos.pexels.com/1920.mp4': () => new Response(MP4),
  })
  const saved = await server.call('PUT', '/api/library/key', { source: 'pexels', key: 'cle-secrete-123' })
  assert.equal(saved.body.sources.find((item: { id: string }) => item.id === 'pexels').ready, true)
  assert.equal(JSON.stringify(saved.body).includes('cle-secrete'), false)
  const { results } = (await search('source=pexels&q=ciel&kind=video')).body
  assert.equal(calls.at(-1)!.headers.get('authorization'), 'cle-secrete-123')
  assert.match((await server.call('POST', '/api/library/import', { id: results[0].id })).body.url, /\.mp4$/)
  // La clé survit aux autres réglages.
  await server.call('PATCH', '/api/stages/main', { name: 'Salle' })
  assert.match(readFileSync(process.env.SETTINGS_PATH!, 'utf8'), /cle-secrete-123/)

  stub({ 'https://pixabay.com/api/': () => new Response('[ERROR 400] Invalid or missing API key', { status: 400 }) })
  assert.match((await server.call('PUT', '/api/library/key', { source: 'pixabay', key: 'mauvaise-cle' })).body.error, /Pixabay/)
})

test('sans internet, le message rassure', async () => {
  stub({})
  const { status, body } = await search('source=commons&q=mer')
  assert.equal(status, 502)
  assert.match(body.error, /restent disponibles/)
})
