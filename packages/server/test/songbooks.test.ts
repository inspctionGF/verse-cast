import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { buildSongSlides, COMPANION_TOKEN_HEADER } from '@verse-cast/shared'
import { startTestServer } from './harness.js'

/** Petites archives .vpc chiffrées en AES-256, générées pour les tests. */
const ENCRYPTED_SONGBOOK = Buffer.from(
  'UEsDBBQAAQBjAFVUmV0AAAAA8gAAAF0BAAAMAAsAcmVjdWVpbC5qc29uAZkHAAIAQUUDCADEm812iQMj4Hn1D9o5wHHOdHjMqZZKfiit9u83GIUHCKQeEBgBAU8e7K4XnQPvNUAnnNsQSqQSebsjoaG3IpSUwa4O53mvtugdgQJTVlQAqLyPF0JgpSzPj+qZ+c8NKD4IH4KgXRAKr+CGN+XBN35YU3R/PfM/ERJwPYH1GgW802g5cWjLStJ8bb2UT5eNBUNfMHmkdvAs73CehtOb9zmjmUbJESQVYJ59VINzBGBPtsPrwRBRjwX/8j+38YbLwI+fJ2ddi94Ecrv0yqDBYBQu0jkNTMKHOfAVxQxS/JS1lkGXk/W5Kr57UHlkeogrz5hU8FBLAQIUABQAAQBjAFVUmV0AAAAA8gAAAF0BAAAMAAsAAAAAAAAAAACAAQAAAAByZWN1ZWlsLmpzb24BmQcAAgBBRQMIAFBLBQYAAAAAAQABAEUAAAAnAQAAAAA=',
  'base64',
)
const ENCRYPTED_BIBLE = Buffer.from(
  'UEsDBBQAAQBjAFVUmV0AAAAA0QAAADABAAAKAAsAYmlibGUuanNvbgGZBwACAEFFAwgAzl/mqDLTAO9C8tE+pAQzYKCq8iQlywXW87ajhBBq37ZmHqBimMJaaLNQ71/W30HmbaGFLce5CCQMUA6StDawid0msyusVVm1MGSIRZZOneFYx3zeex8IFyZw2JRZuGF/KTGOszxXexjPeNXWrqxQ0JUeCl9QFk8yQuQXKdh7WEN4eakcAK+WMmZ8aOKXETAV+u4glAk7XW/42XCE1cHKQHCpvvMXkZAOhAAyNLA1gHgaQXkAPa+zLVTT1umCWadPZMfttkY6QN8/qdYDVfeNlnJQSwECFAAUAAEAYwBVVJldAAAAANEAAAAwAQAACgALAAAAAAAAAAAAgAEAAAAAYmlibGUuanNvbgGZBwACAEFFAwgAUEsFBgAAAAABAAEAQwAAAAQBAAAAAA==',
  'base64',
)

let server: Awaited<ReturnType<typeof startTestServer>>

before(async () => {
  server = await startTestServer()
})
after(() => server.close())
beforeEach(async () => {
  await server.call('DELETE', '/api/queue')
  await server.call('POST', '/api/reset', {})
  for (const songbook of (await server.call('GET', '/api/songbooks')).body.songbooks) {
    await server.call('DELETE', `/api/songbooks/${songbook.id}`)
  }
  for (const song of (await server.call('GET', '/api/songs')).body.songs) {
    await server.call('DELETE', `/api/songs/${song.id}`)
  }
  for (const translation of (await server.call('GET', '/api/translations')).body.filter((item: { imported?: boolean }) => item.imported)) {
    await server.call('DELETE', `/api/bibles/imported/${translation.code}`)
  }
})

const createSong = async (title: string, lyrics: string) =>
  (await server.call('POST', '/api/songs', { title, lyrics })).body.song as { id: string; title: string }

const upload = (url: string, payload: Buffer | string) =>
  server.inject({ method: 'POST', url, payload, headers: { 'content-type': 'application/octet-stream' } })

test('recueils : créer, ajouter des chants, filtrer, renommer et supprimer', async () => {
  const first = await createSong('Grand Dieu', 'Grand Dieu')
  const second = await createSong('Alléluia', 'Alléluia')
  const created = await server.call('POST', '/api/songbooks', { name: 'Mon recueil', abbreviation: 'MR', description: 'Nos chants' })
  assert.equal(created.status, 200)
  const book = created.body.songbook as { id: string; name: string; source: string; songCount: number }
  assert.equal(book.source, 'local')
  assert.equal((await server.call('POST', '/api/songbooks', { name: 'mon recueil', abbreviation: 'X' })).status, 400)

  const added = await server.call('POST', `/api/songbooks/${book.id}/songs`, { songIds: [first.id, second.id] })
  assert.equal(added.status, 200)
  assert.equal(added.body.added, 2)
  assert.equal(added.body.already, 0)

  const filtered = (await server.call('GET', `/api/songs?songbook=${book.id}`)).body.songs as Array<{ id: string; title: string; number?: number }>
  assert.deepEqual(
    filtered.map((song) => [song.title, song.number]),
    [
      ['Grand Dieu', 1],
      ['Alléluia', 2],
    ],
  )
  const searched = (await server.call('GET', `/api/songs?q=alleluia&songbook=${book.id}`)).body.songs as Array<{ id: string; number?: number }>
  assert.deepEqual(
    searched.map((song) => song.id),
    [second.id],
  )
  assert.equal(searched[0]!.number, 2)
  assert.equal((await server.call('GET', `/api/songbooks/${book.id}`)).body.songbook.songCount, 2)

  const renamed = await server.call('PUT', `/api/songbooks/${book.id}`, { name: 'Recueil de l’église', abbreviation: 'RE' })
  assert.equal(renamed.body.songbook.name, 'Recueil de l’église')

  const secondBook = (await server.call('POST', '/api/songbooks', { name: 'Autre recueil' })).body.songbook as { id: string }
  const membership = await server.call('PUT', `/api/songs/${first.id}/songbooks`, { songbookIds: [book.id, secondBook.id] })
  assert.equal(membership.status, 200)
  assert.deepEqual((await server.call('GET', `/api/songs/${first.id}`)).body.song.songbookIds.sort(), [book.id, secondBook.id].sort())
  assert.equal((await server.call('DELETE', `/api/songbooks/${book.id}/songs/${first.id}`)).status, 200)
  assert.deepEqual((await server.call('GET', `/api/songs/${first.id}`)).body.song.songbookIds, [secondBook.id])

  // Supprimer le recueil garde les chants ; supprimer le chant met les compteurs à jour.
  await server.call('DELETE', `/api/songbooks/${secondBook.id}`)
  assert.deepEqual((await server.call('GET', `/api/songs/${first.id}`)).body.song.songbookIds, [])
  await server.call('DELETE', `/api/songs/${second.id}`)
  assert.equal((await server.call('GET', `/api/songbooks/${book.id}`)).body.songbook.songCount, 0)
  assert.equal((await server.call('GET', `/api/songs/${first.id}`)).status, 200)
})

test('import d’un recueil .vpc chiffré : chants, ordre de passage, dédoublonnage', async () => {
  const response = await upload('/api/songbooks/import?filename=Recueil%20chiffr%C3%A9.vpc', ENCRYPTED_SONGBOOK)
  assert.equal(response.statusCode, 200)
  const result = response.json().results[0]
  assert.equal(result.error, undefined)
  assert.equal(result.songbookName, 'Recueil chiffré')
  assert.equal(result.imported, 2)
  assert.equal(result.songbookCreated, true)

  const book = (await server.call('GET', '/api/songbooks')).body.songbooks.find((item: { name: string }) => item.name === 'Recueil chiffré')
  assert.equal(book.source, 'catalog')
  assert.equal(book.abbreviation, 'TST')
  assert.equal(book.songCount, 2)

  const songs = (await server.call('GET', `/api/songs?songbook=${book.id}`)).body.songs as Array<{ id: string; title: string; number: number }>
  assert.deepEqual(
    songs.map((song) => [song.number, song.title]),
    [
      [1, 'Chant test'],
      [2, 'Autre chant'],
    ],
  )
  const detail = (await server.call('GET', `/api/songs/${songs[0]!.id}`)).body.song
  assert.deepEqual(detail.arrangement, ['Couplet 1', 'Refrain', 'Couplet 2', 'Refrain'])
  assert.deepEqual(
    buildSongSlides(detail).map((slide: { label: string; text: string }) => [slide.label, slide.text]),
    [
      ['Couplet 1', 'Premier couplet\nLigne deux'],
      ['Refrain', 'Refrain test'],
      ['Couplet 2', 'Deuxième couplet'],
      ['Refrain', 'Refrain test'],
    ],
  )

  // Réimport : rien de neuf, rien de dupliqué.
  const again = (await upload('/api/songbooks/import?filename=Recueil%20chiffr%C3%A9.vpc', ENCRYPTED_SONGBOOK)).json().results[0]
  assert.equal(again.songbookCreated, false)
  assert.equal(again.imported, 0)
  assert.equal(again.linked, 0)
  assert.equal(again.alreadyPresent, 2)
  assert.equal((await server.call('GET', '/api/songs')).body.songs.length, 2)

  // Un second recueil réutilise « Autre chant » sans le dupliquer.
  const second = JSON.stringify({
    Abbreviation: 'BIS',
    Songs: [
      { ID: 1, Text: 'Autre chant', Verses: [{ Text: 'Un seul verset' }] },
      { ID: 2, Text: 'Nouveau chant', Verses: [{ Text: 'Nouveau couplet' }] },
      { Text: 'Sans numéro', Verses: [{ Text: 'Troisième couplet' }] },
    ],
    Text: 'Recueil bis',
  })
  const bisResult = (await upload('/api/songbooks/import?filename=Recueil%20bis.json', second)).json().results[0]
  assert.equal(bisResult.imported, 2)
  assert.equal(bisResult.linked, 1)
  assert.equal(bisResult.alreadyPresent, 0)
  assert.equal((await server.call('GET', '/api/songs')).body.songs.length, 4)
  const bis = (await server.call('GET', '/api/songbooks')).body.songbooks.find((item: { name: string }) => item.name === 'Recueil bis')
  const bisSongs = (await server.call('GET', `/api/songs?songbook=${bis.id}`)).body.songs as Array<{ id: string; title: string; number: number }>
  assert.equal(bisSongs[0]!.id, songs[1]!.id)
  assert.deepEqual(
    bisSongs.map((song) => [song.number, song.title]),
    [
      [1, 'Autre chant'],
      [2, 'Nouveau chant'],
      [3, 'Sans numéro'],
    ],
  )
})

test('Bibles .vpc : import chiffré, lecture, recherche, doublon et suppression', async () => {
  const first = (await upload('/api/bibles/import?filename=Bible%20test.vpc', ENCRYPTED_BIBLE)).json().results[0]
  assert.equal(first.status, 'imported')
  assert.equal(first.code, 'TSTB')
  assert.equal(first.name, 'Bible test')
  assert.equal(first.language, 'fr')
  assert.equal(first.books, 1)
  assert.equal(first.verses, 4)

  const translations = (await server.call('GET', '/api/translations')).body as Array<{ code: string; imported?: boolean }>
  assert.ok(translations.some((translation) => translation.code === 'TSTB' && translation.imported === true))
  assert.ok(translations.some((translation) => translation.code === 'LSG' && !translation.imported))

  const books = (await server.call('GET', '/api/books?translation=TSTB')).body
  assert.deepEqual(
    books.map((book: { order: number; nameFr: string; chapterCount: number }) => [book.order, book.nameFr, book.chapterCount]),
    [[43, 'Jean', 3]],
  )
  const chapter = (await server.call('GET', '/api/chapter?translation=TSTB&book=43&chapter=3')).body as Array<{
    id: number
    reference: string
    verse: number
    text: string
  }>
  assert.deepEqual(
    chapter.map((verse) => [verse.reference, verse.verse, verse.text]),
    [
      ['Jean 3:1', 1, 'Verset un'],
      ['Jean 3:16', 16, 'Verset seize'],
      ['Jean 3:17', 17, 'Verset dix-sept'],
    ],
  )
  assert.ok(chapter.every((verse) => verse.id >= 10_000_000))
  assert.equal((await server.call('GET', '/api/verse?ref=Jean%203:16&translation=TSTB')).body[0].text, 'Verset seize')
  assert.equal((await server.call('GET', '/api/search?q=seize&translation=TSTB')).body[0].reference, 'Jean 3:16')
  const all = (await server.call('GET', '/api/search/all?q=seize')).body as Array<{ translationCode: string; reference: string }>
  assert.ok(all.some((verse) => verse.translationCode === 'TSTB' && verse.reference === 'Jean 3:16'))

  // Même fichier : mise à jour sur place, sans doublon.
  const updated = (await upload('/api/bibles/import?filename=Bible%20test.vpc', ENCRYPTED_BIBLE)).json().results[0]
  assert.equal(updated.status, 'updated')
  assert.equal((await server.call('GET', '/api/translations')).body.filter((translation: { code: string }) => translation.code === 'TSTB').length, 1)

  // Un code déjà livré (LSG) est refusé.
  const duplicate = JSON.stringify({
    Abbreviation: 'LSG',
    Language: 'fr',
    Text: 'Doublon Segond',
    Testaments: [{ Books: [{ ID: 42, Text: 'Jean', Chapters: [{ ID: 3, Verses: [{ ID: 16, Text: 'Texte' }] }] }] }],
  })
  assert.equal((await upload('/api/bibles/import?filename=doublon.json', duplicate)).json().results[0].status, 'exists')
  assert.equal((await server.call('GET', '/api/translations')).body.filter((translation: { code: string }) => translation.code === 'LSG').length, 1)

  assert.equal((await server.call('DELETE', '/api/bibles/imported/TSTB')).status, 200)
  assert.equal((await server.call('GET', '/api/translations')).body.some((translation: { code: string }) => translation.code === 'TSTB'), false)
  assert.equal((await server.call('DELETE', '/api/bibles/imported/TSTB')).status, 404)
})

test('compagnon : recueils d’abord, puis recherche par numéro ou par mots dans le recueil ouvert', async () => {
  const first = await createSong('Grand Dieu', 'Nous te bénissons')
  const second = await createSong('Alléluia', 'Nous chantons')
  await createSong('Sans recueil', 'Nous voici')
  const { songbook } = (await server.call('POST', '/api/songbooks', { name: 'Recueil du téléphone' })).body
  await server.call('POST', `/api/songbooks/${songbook.id}/songs`, { songIds: [first.id, second.id] })

  assert.equal((await server.call('GET', '/api/companion/songbooks')).status, 403)
  const { pin } = (await server.call('POST', '/api/companion/setup', { enabled: true, regenerate: true })).body
  const { token } = (await server.call('POST', '/api/companion/login', { pin })).body
  const get = async (url: string) => (await server.call('GET', url, undefined, { [COMPANION_TOKEN_HEADER]: token })).body
  const titles = async (query: string) => (await get(`/api/companion/songs?${query}`)).songs.map((song: { title: string }) => song.title)

  assert.deepEqual(await get('/api/companion/songbooks'), {
    songbooks: [{ id: songbook.id, name: 'Recueil du téléphone', songCount: 2 }],
    unfiled: 1,
  })
  assert.deepEqual(await titles(''), [])
  assert.equal((await titles('q=nous')).length, 3)
  assert.deepEqual(await titles(`songbook=${songbook.id}`), ['Grand Dieu', 'Alléluia'])
  assert.deepEqual(await titles(`q=chantons&songbook=${songbook.id}`), ['Alléluia'])
  assert.deepEqual(await titles(`q=2&songbook=${songbook.id}`), ['Alléluia'])
  assert.deepEqual(await titles('q=nous&songbook=aucun'), ['Sans recueil'])

  await server.call('PUT', `/api/songs/${first.id}`, { title: 'Grand Dieu', lyrics: 'Paroles corrigées' })
  assert.equal((await get('/api/companion/songs?q=grand')).songs[0].excerpt, 'Paroles corrigées')
})

test('chants préparés par une IA : lots réunis dans un recueil, réponse entourée de texte, réponse coupée', async () => {
  const song = (numero: number | undefined, titre: string) => ({ numero, titre, sections: [{ nom: 'Couplet 1', paroles: [`Paroles de ${titre}`] }] })
  const send = async (content: string) =>
    (await upload(`/api/songbooks/import?filename=${encodeURIComponent('Réponse collée.json')}`, content)).json().results[0]
  const batch = (chants: object[], recueil?: object) => JSON.stringify({ format: 'versecast-chants', version: 1, recueil, chants })

  const first = await send(`Voici {2} chants :\n\`\`\`json\n${batch([song(12, 'Un'), { titre: 'Vide' }], { nom: 'Joie' })}\n\`\`\`\nIl en reste 5.`)
  assert.deepEqual([first.songbookName, first.songbookCreated, first.imported], ['Joie', true, 1])
  assert.deepEqual(first.skipped, [{ title: 'Vide', error: 'Le champ « sections » manque.' }])

  // Même nom de fichier, autre recueil : seul le nom du recueil compte.
  assert.equal((await send(batch([song(1, 'Autre')], { nom: 'Paix' }))).songbookCreated, true)
  const second = await send(batch([song(undefined, 'Un'), song(undefined, 'Deux')], { nom: 'joie' }))
  assert.deepEqual([second.songbookCreated, second.imported, second.alreadyPresent], [false, 1, 1])
  const books = (await server.call('GET', '/api/songbooks')).body.songbooks as Array<{ id: string; name: string; source: string }>
  const joy = books.find((book) => book.name === 'Joie')!
  assert.equal(joy.source, 'local')
  const songs = (await server.call('GET', `/api/songs?songbook=${joy.id}`)).body.songs as Array<{ title: string; number: number }>
  assert.deepEqual(
    songs.map(({ number, title }) => [number, title]),
    [
      [12, 'Un'],
      [13, 'Deux'],
    ],
  )

  const loose = await send(batch([song(undefined, 'Seul'), song(undefined, 'Un')]))
  assert.deepEqual([loose.songbookId, loose.imported, loose.alreadyPresent], [undefined, 1, 1])
  assert.match((await send(batch([song(1, 'Coupé')]).slice(0, -4))).error, /réponse a pu être coupée/)
})

test('les réponses longues sont compressées pour qui l’accepte', async () => {
  for (let index = 0; index < 12; index += 1) await createSong(`Chant ${index}`, `Des paroles assez longues pour peser, couplet ${index}`)
  const plain = await server.inject({ method: 'GET', url: '/api/songs' })
  const small = await server.inject({ method: 'GET', url: '/api/songs', headers: { 'accept-encoding': 'gzip' } })
  assert.equal(plain.headers['content-encoding'], undefined)
  assert.equal(small.headers['content-encoding'], 'gzip')
  assert.deepEqual(JSON.parse(gunzipSync(small.rawPayload).toString()), plain.json())
})
