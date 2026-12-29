import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, before, beforeEach, test } from 'node:test'
import { DEFAULT_THEME, type BackupManifest } from '@verse-cast/shared'
import { startTestServer } from './harness.js'

/** Bible .vpc chiffrée en AES-256, générée pour les tests. */
const ENCRYPTED_BIBLE = Buffer.from(
  'UEsDBBQAAQBjAFVUmV0AAAAA0QAAADABAAAKAAsAYmlibGUuanNvbgGZBwACAEFFAwgAzl/mqDLTAO9C8tE+pAQzYKCq8iQlywXW87ajhBBq37ZmHqBimMJaaLNQ71/W30HmbaGFLce5CCQMUA6StDawid0msyusVVm1MGSIRZZOneFYx3zeex8IFyZw2JRZuGF/KTGOszxXexjPeNXWrqxQ0JUeCl9QFk8yQuQXKdh7WEN4eakcAK+WMmZ8aOKXETAV+u4glAk7XW/42XCE1cHKQHCpvvMXkZAOhAAyNLA1gHgaQXkAPa+zLVTT1umCWadPZMfttkY6QN8/qdYDVfeNlnJQSwECFAAUAAEAYwBVVJldAAAAANEAAAAwAQAACgALAAAAAAAAAAAAgAEAAAAAYmlibGUuanNvbgGZBwACAEFFAwgAUEsFBgAAAAABAAEAQwAAAAQBAAAAAA==',
  'base64',
)
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(2000, 7)])
const BINARY = { 'content-type': 'application/octet-stream' }

let server: Awaited<ReturnType<typeof startTestServer>>
let backupRoot: string

before(async () => {
  server = await startTestServer()
  backupRoot = mkdtempSync(join(tmpdir(), 'verse-cast-backup-'))
})
after(async () => {
  await server.close()
  rmSync(backupRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

beforeEach(async () => {
  for (const agenda of (await server.call('GET', '/api/agendas')).body.agendas) {
    await server.call('DELETE', `/api/agendas/${agenda.id}`)
  }
  for (const songbook of (await server.call('GET', '/api/songbooks')).body.songbooks) {
    await server.call('DELETE', `/api/songbooks/${songbook.id}`)
  }
  for (const song of (await server.call('GET', '/api/songs')).body.songs) {
    await server.call('DELETE', `/api/songs/${song.id}`)
  }
  for (const translation of (await server.call('GET', '/api/translations')).body.filter((item: { imported?: boolean }) => item.imported)) {
    await server.call('DELETE', `/api/bibles/imported/${translation.code}`)
  }
  for (const preset of (await server.call('GET', '/api/themes')).body.presets.filter((item: { id: string }) => item.id.startsWith('custom-'))) {
    await server.call('DELETE', `/api/themes/${preset.id}`)
  }
  const uploads = (await server.call('GET', '/api/assets')).body.media.filter((item: { bundled: boolean }) => !item.bundled)
  if (uploads.length > 0) await server.call('DELETE', '/api/assets', { urls: uploads.map((item: { url: string }) => item.url) })
  await server.call('PATCH', '/api/preferences', { ccliLicense: '' })
})

const folderOf = (name: string) => join(backupRoot, name)

async function uploadAsset(name: string, payload = PNG) {
  const response = await server.inject({
    method: 'POST',
    url: `/api/assets/file?name=${encodeURIComponent(name)}`,
    payload,
    headers: BINARY,
  })
  return (response.json() as { url: string }).url
}

async function importBible() {
  const response = await server.inject({
    method: 'POST',
    url: '/api/bibles/import?filename=Bible%20test.vpc',
    payload: ENCRYPTED_BIBLE,
    headers: BINARY,
  })
  assert.equal(response.statusCode, 200)
}

async function createData() {
  const song = (await server.call('POST', '/api/songs', { title: 'Chant sauvegardé', lyrics: 'Paroles' })).body.song as { id: string; title: string }
  const songbook = (await server.call('POST', '/api/songbooks', { name: 'Recueil sauvegardé' })).body.songbook as { id: string; name: string }
  await server.call('POST', `/api/songbooks/${songbook.id}/songs`, { songIds: [song.id] })
  const agenda = (await server.call('POST', '/api/agendas', { name: 'Culte de sauvegarde', items: [{ reference: 'Jean 3:16', translation: 'LSG' }] })).body.agenda as { id: string; name: string }
  const mediaUrl = await uploadAsset('photo.png')
  await importBible()
  await server.call('POST', '/api/themes', { name: 'Thème sauvegardé', theme: DEFAULT_THEME })
  await server.call('PATCH', '/api/preferences', { ccliLicense: '123456' })
  return { song, songbook, agenda, mediaUrl }
}

const manifestOf = (folder: string) => JSON.parse(readFileSync(join(folder, 'sauvegarde.json'), 'utf8')) as BackupManifest

test('sauvegarde puis restauration : les données reviennent, et une copie de sécurité garde l’état remplacé', async () => {
  const { song, songbook, agenda, mediaUrl } = await createData()
  const folder = folderOf('complète')

  const initial = (await server.call('GET', `/api/backup?folder=${encodeURIComponent(folder)}`)).body
  assert.equal(initial.folder.exists, false)
  assert.equal(initial.folder.problem, null)
  assert.ok(initial.suggestedFolder)
  const source = (id: string) => initial.source.find((item: { id: string }) => item.id === id)
  assert.deepEqual(
    ['songs', 'bibles', 'media', 'services', 'settings'].map((id) => source(id).count),
    [1, 1, 1, 1, 1],
  )

  const backed = await server.call('POST', '/api/backup', {
    folder,
    categories: { songs: 'keep', bibles: 'keep', media: 'keep', services: 'keep', settings: 'keep' },
  })
  assert.equal(backed.status, 200)
  assert.equal(backed.body.manifest.format, 'versecast-sauvegarde')
  assert.deepEqual(
    backed.body.manifest.categories.map((item: { id: string }) => item.id),
    ['songs', 'bibles', 'media', 'services', 'settings'],
  )
  assert.ok(existsSync(join(folder, 'chants', 'songs.sqlite')))
  assert.ok(existsSync(join(folder, 'bibles', 'bibles-imported.sqlite')))
  assert.ok(existsSync(join(folder, 'reglages', 'settings.json')))
  assert.equal(readdirSync(join(folder, 'services')).length, 1)
  assert.ok(readdirSync(join(folder, 'medias')).length >= 2)

  const status = (await server.call('GET', `/api/backup?folder=${encodeURIComponent(folder)}`)).body
  assert.equal(status.folder.problem, null)
  assert.equal(status.folder.manifest.categories.length, 5)

  // On efface et modifie les données : la restauration doit les remettre comme dans la sauvegarde.
  await server.call('DELETE', `/api/songs/${song.id}`)
  await server.call('DELETE', `/api/songbooks/${songbook.id}`)
  await server.call('DELETE', `/api/agendas/${agenda.id}`)
  await server.call('DELETE', '/api/assets', { urls: [mediaUrl] })
  await server.call('DELETE', '/api/bibles/imported/TSTB')
  const theme = (await server.call('GET', '/api/themes')).body.presets.find((item: { name: string }) => item.name === 'Thème sauvegardé')
  await server.call('DELETE', `/api/themes/${theme.id}`)
  await server.call('PATCH', '/api/preferences', { ccliLicense: '999' })

  assert.equal((await server.call('GET', '/api/songs')).body.songs.length, 0)
  assert.equal((await server.call('GET', '/api/agendas')).body.agendas.length, 0)

  const restored = await server.call('POST', '/api/backup/restore', {
    folder,
    categories: ['songs', 'bibles', 'media', 'services', 'settings'],
  })
  assert.equal(restored.status, 200)
  assert.deepEqual(restored.body.restored, ['songs', 'bibles', 'media', 'services', 'settings'])
  assert.ok(existsSync(join(restored.body.safetyFolder, 'sauvegarde.json')))
  // La copie de sécurité garde l'état juste avant la restauration (plus aucun chant).
  assert.equal(manifestOf(restored.body.safetyFolder).categories.find((item) => item.id === 'songs')!.count, 0)

  assert.deepEqual((await server.call('GET', '/api/songs')).body.songs.map((item: { title: string }) => item.title), ['Chant sauvegardé'])
  assert.deepEqual((await server.call('GET', '/api/songbooks')).body.songbooks.map((item: { name: string }) => item.name), ['Recueil sauvegardé'])
  assert.deepEqual((await server.call('GET', '/api/agendas')).body.agendas.map((item: { name: string }) => item.name), ['Culte de sauvegarde'])
  assert.ok((await server.call('GET', '/api/assets')).body.media.some((item: { url: string }) => item.url === mediaUrl))
  assert.ok((await server.call('GET', '/api/translations')).body.some((item: { code: string }) => item.code === 'TSTB'))
  assert.ok((await server.call('GET', '/api/themes')).body.presets.some((item: { name: string }) => item.name === 'Thème sauvegardé'))
  assert.equal((await server.call('GET', '/api/preferences')).body.preferences.ccliLicense, '123456')

  const finalStatus = (await server.call('GET', `/api/backup?folder=${encodeURIComponent(folder)}`)).body
  assert.equal(finalStatus.source.find((item: { id: string }) => item.id === 'songs').count, 1)
})

test('« Conserver » garde les médias déjà sauvegardés, « Effacer avant » les retire', async () => {
  const folder = folderOf('médias')
  const firstUrl = await uploadAsset('premier.png')
  const firstFile = firstUrl.split('/').pop()!

  const first = await server.call('POST', '/api/backup', { folder, categories: { media: 'keep' } })
  assert.equal(first.status, 200)
  assert.equal(first.body.manifest.categories[0].count, 1)
  assert.ok(existsSync(join(folder, 'medias', firstFile)))

  // Sauvegarder une seule catégorie ne retire pas les autres de la sauvegarde du dossier.
  await server.call('POST', '/api/songs', { title: 'Un chant', lyrics: 'Paroles' })
  const songsOnly = await server.call('POST', '/api/backup', { folder, categories: { songs: 'keep' } })
  assert.deepEqual(songsOnly.body.manifest.categories.map((item: { id: string }) => item.id), ['songs', 'media'])

  await server.call('DELETE', '/api/assets', { urls: [firstUrl] })
  const secondUrl = await uploadAsset('second.png')
  const secondFile = secondUrl.split('/').pop()!
  const mediaOf = (manifest: BackupManifest) => manifest.categories.find((item) => item.id === 'media')!

  const kept = await server.call('POST', '/api/backup', { folder, categories: { media: 'keep' } })
  assert.equal(mediaOf(kept.body.manifest).count, 2)
  assert.deepEqual(kept.body.manifest.categories.map((item: { id: string }) => item.id), ['songs', 'media'])
  assert.ok(existsSync(join(folder, 'medias', firstFile)))
  assert.ok(existsSync(join(folder, 'medias', secondFile)))

  const cleaned = await server.call('POST', '/api/backup', { folder, categories: { media: 'clean' } })
  assert.equal(mediaOf(cleaned.body.manifest).count, 1)
  assert.equal(existsSync(join(folder, 'medias', firstFile)), false)
  assert.ok(existsSync(join(folder, 'medias', secondFile)))
})

test('le flux d’avancement suit la sauvegarde et la restauration jusqu’au résultat', async () => {
  await createData()
  const folder = folderOf('flux')
  const eventsOf = (body: string) => body.split('\n').filter(Boolean).map((line) => JSON.parse(line) as { type: string; progress?: { task: string; label: string; fraction: number }; result?: any; error?: string })
  const progressOf = (events: ReturnType<typeof eventsOf>) => events.filter((event) => event.type === 'progress').map((event) => event.progress!)

  const backed = await server.inject({
    method: 'POST',
    url: '/api/backup?progress=1',
    payload: { folder, categories: { songs: 'keep', media: 'keep', services: 'keep', settings: 'keep' } },
  })
  assert.equal(backed.statusCode, 200)
  assert.match(String(backed.headers['content-type']), /ndjson/)
  const backupEvents = eventsOf(backed.body)
  const backupProgress = progressOf(backupEvents)
  assert.ok(backupProgress.length >= 3)
  assert.ok(backupProgress.every((item) => item.task === 'backup'))
  assert.ok(backupProgress.every((item) => item.fraction >= 0 && item.fraction <= 1))
  const fractions = backupProgress.map((item) => item.fraction)
  assert.deepEqual(fractions, [...fractions].sort((a, b) => a - b))
  assert.equal(backupProgress.at(-1)!.fraction, 1)
  assert.ok(backupProgress.some((item) => /Médias/.test(item.label)))
  const backupResult = backupEvents.at(-1)!
  assert.equal(backupResult.type, 'result')
  assert.equal(backupResult.result.ok, true)
  assert.equal(backupResult.result.manifest.categories.length, 4)

  const restored = await server.inject({
    method: 'POST',
    url: '/api/backup/restore?progress=1',
    payload: { folder, categories: ['songs', 'services'] },
  })
  assert.equal(restored.statusCode, 200)
  const restoreEvents = eventsOf(restored.body)
  const restoreProgress = progressOf(restoreEvents)
  assert.ok(restoreProgress.some((item) => item.task === 'restore' && /Copie de sécurité/.test(item.label)))
  assert.ok(restoreProgress.some((item) => item.task === 'restore' && /Restauration/.test(item.label)))
  assert.equal(restoreProgress.at(-1)!.fraction, 1)
  const restoreResult = restoreEvents.at(-1)!
  assert.equal(restoreResult.type, 'result')
  assert.deepEqual(restoreResult.result.restored, ['songs', 'services'])
  assert.ok(existsSync(join(restoreResult.result.safetyFolder, 'sauvegarde.json')))
})

test('un dossier étranger, un dossier de données ou une sauvegarde incomplète sont refusés', async () => {
  const foreign = folderOf('étranger')
  mkdirSync(foreign, { recursive: true })
  writeFileSync(join(foreign, 'notes.txt'), 'À moi', 'utf8')
  const refused = await server.call('POST', '/api/backup', { folder: foreign, categories: { songs: 'keep' } })
  assert.equal(refused.status, 400)
  assert.match(refused.body.error, /ne viennent pas de VerseCast/)

  const insideData = join(dirname(process.env.SETTINGS_PATH!), 'sauvegarde')
  const inside = await server.call('POST', '/api/backup', { folder: insideData, categories: { songs: 'keep' } })
  assert.equal(inside.status, 400)
  assert.match(inside.body.error, /en dehors des données/)

  const empty = folderOf('vide')
  mkdirSync(empty, { recursive: true })
  const missing = await server.call('POST', '/api/backup/restore', { folder: empty, categories: ['songs'] })
  assert.equal(missing.status, 400)
  assert.match(missing.body.error, /Aucune sauvegarde/)

  const noCategory = await server.call('POST', '/api/backup', { folder: folderOf('sans-catégorie'), categories: {} })
  assert.equal(noCategory.status, 400)
  assert.match(noCategory.body.error, /au moins une catégorie/)

  const partial = folderOf('partielle')
  assert.equal((await server.call('POST', '/api/backup', { folder: partial, categories: { songs: 'keep' } })).status, 200)
  const wrongCategory = await server.call('POST', '/api/backup/restore', { folder: partial, categories: ['media'] })
  assert.equal(wrongCategory.status, 400)
  assert.match(wrongCategory.body.error, /ne contient pas/)

  rmSync(join(partial, 'chants', 'songs.sqlite'))
  const incomplete = await server.call('POST', '/api/backup/restore', { folder: partial, categories: ['songs'] })
  assert.equal(incomplete.status, 400)
  assert.match(incomplete.body.error, /incomplète/)
  assert.equal(readdirSync(partial).some((name) => name.startsWith('sauvegarde-avant-restauration')), false)
})
