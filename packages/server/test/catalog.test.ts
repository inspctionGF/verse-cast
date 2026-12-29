import assert from 'node:assert/strict'
import { createServer, type Server } from 'node:http'
import { after, before, test } from 'node:test'
import { startTestServer } from './harness.js'

const SONGBOOK = Buffer.from(
  'UEsDBBQAAQBjAFVUmV0AAAAA8gAAAF0BAAAMAAsAcmVjdWVpbC5qc29uAZkHAAIAQUUDCADEm812iQMj4Hn1D9o5wHHOdHjMqZZKfiit9u83GIUHCKQeEBgBAU8e7K4XnQPvNUAnnNsQSqQSebsjoaG3IpSUwa4O53mvtugdgQJTVlQAqLyPF0JgpSzPj+qZ+c8NKD4IH4KgXRAKr+CGN+XBN35YU3R/PfM/ERJwPYH1GgW802g5cWjLStJ8bb2UT5eNBUNfMHmkdvAs73CehtOb9zmjmUbJESQVYJ59VINzBGBPtsPrwRBRjwX/8j+38YbLwI+fJ2ddi94Ecrv0yqDBYBQu0jkNTMKHOfAVxQxS/JS1lkGXk/W5Kr57UHlkeogrz5hU8FBLAQIUABQAAQBjAFVUmV0AAAAA8gAAAF0BAAAMAAsAAAAAAAAAAACAAQAAAAByZWN1ZWlsLmpzb24BmQcAAgBBRQMIAFBLBQYAAAAAAQABAEUAAAAnAQAAAAA=',
  'base64',
)
const BIBLE = Buffer.from(
  'UEsDBBQAAQBjAFVUmV0AAAAA0QAAADABAAAKAAsAYmlibGUuanNvbgGZBwACAEFFAwgAzl/mqDLTAO9C8tE+pAQzYKCq8iQlywXW87ajhBBq37ZmHqBimMJaaLNQ71/W30HmbaGFLce5CCQMUA6StDawid0msyusVVm1MGSIRZZOneFYx3zeex8IFyZw2JRZuGF/KTGOszxXexjPeNXWrqxQ0JUeCl9QFk8yQuQXKdh7WEN4eakcAK+WMmZ8aOKXETAV+u4glAk7XW/42XCE1cHKQHCpvvMXkZAOhAAyNLA1gHgaQXkAPa+zLVTT1umCWadPZMfttkY6QN8/qdYDVfeNlnJQSwECFAAUAAEAYwBVVJldAAAAANEAAAAwAQAACgALAAAAAAAAAAAAgAEAAAAAYmlibGUuanNvbgGZBwACAEFFAwgAUEsFBgAAAAABAAEAQwAAAAQBAAAAAA==',
  'base64',
)

const manifest = {
  version: 1,
  updatedAt: '2026-12-25T00:00:00.000Z',
  songbooks: [
    {
      id: 'recueil-chiffre',
      name: 'Recueil chiffré',
      abbreviation: 'TST',
      language: 'fr',
      songs: 2,
      size: SONGBOOK.length,
      file: 'recueils/recueil-chiffre.vpc',
      filename: 'Recueil chiffré.vpc',
    },
  ],
  bibles: [
    {
      id: 'bible-test',
      code: 'TSTB',
      name: 'Bible test',
      language: 'fr',
      books: 1,
      verses: 4,
      size: BIBLE.length,
      file: 'bibles/bible-test.vpc',
      filename: 'Bible test.vpc',
    },
  ],
}

let server: Awaited<ReturnType<typeof startTestServer>>
let catalog: Server
let catalogUrl: string

before(async () => {
  catalog = createServer((request, response) => {
    const path = (request.url ?? '').split('?')[0]
    if (path === '/catalogue/index.json') {
      response.setHeader('content-type', 'application/json')
      response.end(JSON.stringify(manifest))
      return
    }
    if (path === '/catalogue/index-invalide.json') {
      response.setHeader('content-type', 'application/json')
      response.end(JSON.stringify({ version: 1, songbooks: [{ id: 'x', name: 'X', file: '../secret', filename: 'x.vpc' }], bibles: [] }))
      return
    }
    if (path === '/catalogue/recueils/recueil-chiffre.vpc') {
      response.end(SONGBOOK)
      return
    }
    if (path === '/catalogue/bibles/bible-test.vpc') {
      response.end(BIBLE)
      return
    }
    response.statusCode = 404
    response.end('introuvable')
  })
  await new Promise<void>((resolve) => catalog.listen(0, '127.0.0.1', resolve))
  const address = catalog.address()
  const port = typeof address === 'object' && address ? address.port : 0
  catalogUrl = `http://127.0.0.1:${port}/catalogue/`
  server = await startTestServer()
  process.env.CATALOG_URL = catalogUrl
})

after(async () => {
  await server.close()
  await new Promise<void>((resolve) => catalog.close(() => resolve()))
})

test('le catalogue liste les recueils et Bibles disponibles, puis leur état installé', async () => {
  const first = (await server.call('GET', '/api/catalog')).body
  assert.equal(first.configured, true)
  assert.equal(first.error, undefined)
  assert.equal(first.url, `${catalogUrl}index.json`)
  assert.equal(first.updatedAt, manifest.updatedAt)
  assert.equal(first.songbooks.length, 1)
  assert.equal(first.songbooks[0].installed, false)
  assert.equal(first.songbooks[0].songs, 2)
  assert.equal(first.bibles.length, 1)
  assert.equal(first.bibles[0].installed, false)
  assert.equal(first.bibles[0].verses, 4)

  const imported = (await server.call('POST', '/api/catalog/import', { songbooks: ['recueil-chiffre'], bibles: ['bible-test'] })).body
  assert.equal(imported.ok, true)
  assert.equal(imported.songbooks[0].imported, 2)
  assert.equal(imported.songbooks[0].error, undefined)
  assert.equal(imported.bibles[0].status, 'imported')
  assert.equal(imported.bibles[0].code, 'TSTB')

  const books = (await server.call('GET', '/api/songbooks')).body.songbooks
  assert.equal(books.length, 1)
  assert.equal(books[0].source, 'catalog')
  assert.equal(books[0].songCount, 2)
  const translations = (await server.call('GET', '/api/translations')).body
  assert.ok(translations.some((translation: { code: string; imported?: boolean }) => translation.code === 'TSTB' && translation.imported))

  const second = (await server.call('GET', '/api/catalog')).body
  assert.equal(second.songbooks[0].installed, true)
  assert.equal(second.bibles[0].installed, true)

  // Réimport : le recueil ne change pas, la Bible est mise à jour sur place.
  const again = (await server.call('POST', '/api/catalog/import', { songbooks: ['recueil-chiffre'], bibles: ['bible-test'] })).body
  assert.equal(again.songbooks[0].imported, 0)
  assert.equal(again.songbooks[0].alreadyPresent, 2)
  assert.equal(again.bibles[0].status, 'updated')
  assert.equal((await server.call('GET', '/api/translations')).body.filter((translation: { code: string }) => translation.code === 'TSTB').length, 1)
})

test('le téléchargement du catalogue annonce son avancement, puis le résultat', async () => {
  const response = await server.inject({
    method: 'POST',
    url: '/api/catalog/import?progress=1',
    payload: { songbooks: ['recueil-chiffre'], bibles: ['bible-test'] },
  })
  assert.equal(response.statusCode, 200)
  assert.match(String(response.headers['content-type']), /ndjson/)
  const events = response.body
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as { type: string; progress?: { task: string; label: string; fraction: number; total?: number }; result?: any; error?: string })
  const progress = events.filter((event) => event.type === 'progress').map((event) => event.progress!)
  assert.ok(progress.every((item) => item.task === 'catalog'))
  assert.ok(progress.some((item) => /Téléchargement — Recueil chiffré/.test(item.label)))
  assert.ok(progress.some((item) => /Téléchargement — TSTB — Bible test/.test(item.label)))
  assert.ok(progress.some((item) => /Installation — /.test(item.label)))
  assert.ok(progress.every((item) => item.fraction >= 0 && item.fraction <= 1))
  const fractions = progress.map((item) => item.fraction)
  assert.deepEqual(fractions, [...fractions].sort((a, b) => a - b))
  assert.equal(progress.at(-1)!.fraction, 1)
  const last = events.at(-1)!
  assert.equal(last.type, 'result')
  assert.equal(last.result.ok, true)
  assert.equal(last.result.bibles[0].code, 'TSTB')
})

test('un identifiant inconnu et un manifeste invalide sont signalés proprement', async () => {
  const unknown = (await server.call('POST', '/api/catalog/import', { songbooks: ['absent'], bibles: ['absent'] })).body
  assert.match(unknown.songbooks[0].error, /introuvable/i)
  assert.equal(unknown.bibles[0].status, 'error')

  process.env.CATALOG_URL = `${catalogUrl}index-invalide.json`
  const { clearCatalogCache } = await import('../src/catalog.js')
  clearCatalogCache()
  const bad = (await server.call('GET', '/api/catalog')).body
  assert.deepEqual(bad.songbooks, [])
  assert.equal(bad.error, undefined)
  process.env.CATALOG_URL = catalogUrl
  clearCatalogCache()
})

test('un site sans catalogue est distingué d’une panne de connexion', async () => {
  process.env.CATALOG_URL = `${catalogUrl}absent/`
  const { clearCatalogCache } = await import('../src/catalog.js')
  clearCatalogCache()
  const missing = (await server.call('GET', '/api/catalog')).body
  assert.match(missing.error, /pas encore disponible/i)
  assert.doesNotMatch(JSON.stringify(missing), /https?:/)
  assert.deepEqual(missing.songbooks, [])
  process.env.CATALOG_URL = catalogUrl
  clearCatalogCache()
})

test('un catalogue injoignable laisse l’import local possible', async () => {
  process.env.CATALOG_URL = 'http://127.0.0.1:1/catalogue/'
  const { clearCatalogCache } = await import('../src/catalog.js')
  clearCatalogCache()
  const offline = (await server.call('GET', '/api/catalog')).body
  assert.match(offline.error, /injoignable/i)
  assert.doesNotMatch(JSON.stringify(offline), /https?:/)
  assert.deepEqual(offline.songbooks, [])
  assert.equal((await server.call('POST', '/api/catalog/import', { songbooks: ['recueil-chiffre'] })).status, 502)
  process.env.CATALOG_URL = catalogUrl
  clearCatalogCache()
})
