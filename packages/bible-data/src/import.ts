import Database from 'better-sqlite3'
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CANONICAL_BOOKS, formatReference } from '@verse-cast/shared'
import { resolveSqliteBinding } from './native-binding.js'
import {
  clearData,
  createSchema,
  insertBooks,
  insertTranslation,
  insertVerses,
  type InsertVerse,
} from './schema.js'

const HELLOAO_BASE = 'https://bible.helloao.org/api'
const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = join(__dirname, '../../..')
const DB_PATH = join(ROOT_DIR, 'data/bible.sqlite')
const CACHE_DIR = join(ROOT_DIR, 'data/cache')

interface HelloaoTranslation {
  id: string
  name: string
  englishName: string
  language: string
  shortName: string
}

interface HelloaoContentItem {
  type: string
  number?: number
  content?: unknown[]
}

interface HelloaoChapter {
  number: number
  content: HelloaoContentItem[]
}

interface HelloaoBook {
  id: string
  order: number
  name: string
  numberOfChapters: number
  chapters: Array<{
    chapter: HelloaoChapter
  }>
}

interface HelloaoCompleteBible {
  translation: HelloaoTranslation
  books: HelloaoBook[]
}

const HELLOAO_SOURCES = [
  {
    apiId: 'eng_kjv',
    code: 'KJV',
    name: 'King James Version',
    language: 'en',
    cacheFile: 'helloao-eng_kjv.json',
  },
  {
    apiId: 'fra_lsg',
    code: 'LSG',
    name: 'Louis Segond 1910',
    language: 'fr',
    cacheFile: 'helloao-fra_lsg.json',
  },
  {
    apiId: 'hat_pds',
    code: 'KWK',
    name: 'Bib La (1985)',
    language: 'ht',
    cacheFile: 'helloao-hat_pds.json',
  },
  {
    apiId: 'hat_bsa',
    code: 'BSA',
    name: 'Bib Sen An (2023)',
    language: 'ht',
    cacheFile: 'helloao-hat_bsa.json',
  },
] as const

async function loadCachedJson<T>(url: string, cacheFile: string): Promise<T> {
  mkdirSync(CACHE_DIR, { recursive: true })
  const cachePath = join(CACHE_DIR, cacheFile)

  if (existsSync(cachePath)) {
    console.log(`  Cache local : ${cachePath}`)
    return JSON.parse(readFileSync(cachePath, 'utf8')) as T
  }

  console.log(`  Téléchargement : ${url}`)
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Échec du téléchargement (${response.status}) : ${url}`)
  }

  const payload = (await response.json()) as T
  writeFileSync(cachePath, JSON.stringify(payload), 'utf8')
  return payload
}

function extractVerseText(content: unknown[] | undefined): string {
  if (!content) return ''

  const parts: string[] = []

  for (const item of content) {
    if (typeof item === 'string') {
      parts.push(item)
      continue
    }

    if (item && typeof item === 'object' && 'text' in item) {
      const text = (item as { text?: unknown }).text
      if (typeof text === 'string' && text.trim()) {
        parts.push(text)
      }
    }
  }

  return parts.join(' ').replace(/\s+/g, ' ').trim()
}

function mapHelloaoToVerses(bible: HelloaoCompleteBible, code: string): InsertVerse[] {
  const verses: InsertVerse[] = []
  let skippedBooks = 0

  for (const book of bible.books) {
    const canonical = CANONICAL_BOOKS.find((item) => item.order === book.order)
    if (!canonical) {
      skippedBooks += 1
      continue
    }

    for (const chapterWrapper of book.chapters) {
      const chapterNumber = chapterWrapper.chapter.number

      for (const item of chapterWrapper.chapter.content) {
        if (item.type !== 'verse' || item.number == null) continue

        const text = extractVerseText(item.content as unknown[] | undefined)
        if (!text) continue

        verses.push({
          bookOrder: canonical.order,
          chapter: chapterNumber,
          verse: item.number,
          text,
          reference: formatReference(canonical, chapterNumber, item.number),
        })
      }
    }
  }

  if (skippedBooks > 0) {
    console.warn(`  ${skippedBooks} livre(s) helloao ignoré(s)`)
  }

  console.log(`  ${verses.length} versets mappés pour ${code}`)
  return verses
}

async function importHelloaoTranslation(
  db: Database.Database,
  source: (typeof HELLOAO_SOURCES)[number],
): Promise<void> {
  console.log(`\nImport ${source.code} (${source.apiId})…`)
  const url = `${HELLOAO_BASE}/${source.apiId}/complete.json`
  const bible = await loadCachedJson<HelloaoCompleteBible>(url, source.cacheFile)

  const translationId = insertTranslation(db, {
    code: source.code,
    name: source.name,
    language: source.language,
  })

  const bookIdByOrder = insertBooks(
    db,
    translationId,
    CANONICAL_BOOKS.map((book) => ({
      bookOrder: book.order,
      nameFr: book.nameFr,
      nameEn: book.nameEn,
      nameHt: book.nameHt,
      abbrFr: book.abbrFr,
      abbrEn: book.abbrEn,
      abbrHt: book.abbrHt,
      chapterCount: book.chapterCount,
    })),
  )

  const verses = mapHelloaoToVerses(bible, source.code)
  insertVerses(db, source.code, bookIdByOrder, verses)
}

async function main(): Promise<void> {
  mkdirSync(dirname(DB_PATH), { recursive: true })

  const db = new Database(DB_PATH, { nativeBinding: resolveSqliteBinding() })
  createSchema(db)
  clearData(db)

  for (const source of HELLOAO_SOURCES) {
    await importHelloaoTranslation(db, source)
  }

  const stats = db
    .prepare(
      `
      SELECT t.code, COUNT(v.id) AS verse_count
      FROM translations t
      LEFT JOIN books b ON b.translation_id = t.id
      LEFT JOIN verses v ON v.book_id = b.id
      GROUP BY t.code
      ORDER BY t.code
    `,
    )
    .all() as Array<{ code: string; verse_count: number }>

  console.log('\nBase créée :', DB_PATH)
  for (const row of stats) {
    console.log(`  ${row.code}: ${row.verse_count} versets`)
  }

  // La base est livrée en lecture seule (Program Files non inscriptible).
  // Le mode WAL exigerait des fichiers -wal/-shm impossibles à créer ; on force
  // donc un journal rollback (DELETE) persistant dans l'en-tête du fichier.
  db.pragma('journal_mode = DELETE')
  db.close()
}

main().catch((error) => {
  console.error('Erreur import :', error)
  process.exit(1)
})
