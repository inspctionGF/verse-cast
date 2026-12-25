import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { getBookByOrder } from '@verse-cast/shared'
import {
  createSchema,
  insertBooks,
  insertTranslation,
  insertVerses,
} from '../../bible-data/src/schema.js'

const VERSES = [
  { code: 'LSG', name: 'Louis Segond', language: 'fr', prefix: 'Verset' },
  { code: 'KWK', name: 'Kreyòl', language: 'ht', prefix: 'Vèsè' },
]

function createBible(path: string): void {
  const db = new Database(path)
  createSchema(db)
  const john = getBookByOrder(43)!
  for (const { code, name, language, prefix } of VERSES) {
    const books = insertBooks(db, insertTranslation(db, { code, name, language }), [
      { ...john, bookOrder: john.order },
    ])
    insertVerses(
      db,
      code,
      books,
      [16, 17, 18, 19, 20, 21].map((verse) => ({
        bookOrder: john.order,
        chapter: 3,
        verse,
        text: `${prefix} ${verse}`,
        reference: `${john.nameFr} 3:${verse}`,
      })),
    )
  }
  db.pragma('journal_mode = DELETE')
  db.close()
}

/** Serveur complet sur un dossier temporaire : aucune donnée réelle n'est lue ni écrite. */
export async function startTestServer() {
  const dir = mkdtempSync(join(tmpdir(), 'verse-cast-test-'))
  const biblePath = join(dir, 'bible.sqlite')
  createBible(biblePath)
  Object.assign(process.env, {
    BIBLE_DB_PATH: biblePath,
    BIBLE_EXTRA_DB_PATH: join(dir, 'bibles-imported.sqlite'),
    CATALOG_URL: 'http://127.0.0.1:1/catalogue/',
    SETTINGS_PATH: join(dir, 'settings.json'),
    AGENDAS_PATH: join(dir, 'agendas'),
    SONGS_DB_PATH: join(dir, 'songs.sqlite'),
    TIMER_PATH: join(dir, 'timer.json'),
    SESSION_PATH: join(dir, 'session.json'),
    ASSETS_PATH: join(dir, 'assets'),
    CONTROL_DIST: join(dir, 'absent'),
    RENDERER_DIST: join(dir, 'absent'),
  })

  const { createServer } = await import('../src/app.js')
  const { getDb } = await import('../src/db.js')
  const server = await createServer({ port: 0, logger: false })

  async function call(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, payload?: object, headers?: Record<string, string>) {
    const response = await server.app.inject({ method, url, payload, headers })
    return { status: response.statusCode, body: response.json() as any }
  }

  return {
    call,
    inject: server.app.inject.bind(server.app),
    async close() {
      await server.app.close()
      getDb().close()
      rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
    },
  }
}
