import Database from 'better-sqlite3'
import { existsSync } from 'node:fs'
import {
  CANONICAL_BOOKS,
  formatReference,
  normalizeVerseText,
  parseReference,
  type BookTreeItem,
  type ParsedReference,
  type SearchResult,
  type Translation,
  type VerseResult,
} from '@verse-cast/shared'
import { getDatabasePath } from './paths.js'
import { getExtraBibleDb } from './bibles/extra.js'

const DB_PATH = getDatabasePath()
/** Les identifiants de la base complémentaire ne doivent pas entrer en collision avec ceux de la base livrée. */
const EXTRA_ID_OFFSET = 10_000_000

interface BibleDb {
  db: Database.Database
  extra: boolean
}

let dbInstance: Database.Database | null = null

export function getDb(): Database.Database {
  if (!dbInstance) {
    if (!existsSync(DB_PATH)) {
      throw new Error(
        `Base biblique introuvable : ${DB_PATH}. Exécutez "npm run db:import" d'abord.`,
      )
    }
    dbInstance = new Database(DB_PATH, {
      readonly: true,
      fileMustExist: true,
    })
    // La base biblique est en lecture seule (souvent dans Program Files, non
    // inscriptible). Le mode WAL exigerait d'y créer des fichiers -wal/-shm et
    // provoquerait « unable to open database file ». On reste donc en lecture
    // pure, sans journal d'écriture.
    try {
      dbInstance.pragma('query_only = ON')
    } catch {
      // Pragma optionnel — ignorer si indisponible.
    }
  }
  return dbInstance
}

export function listTranslations(): Translation[] {
  const db = getDb()
  const base = db.prepare('SELECT id, code, name, language FROM translations ORDER BY code').all() as Translation[]
  const extra = getExtraBibleDb()
  if (!extra) return base
  const known = new Set(base.map((translation) => translation.code))
  const added = (extra.prepare('SELECT id, code, name, language FROM translations ORDER BY code').all() as Translation[])
    .filter((translation) => !known.has(translation.code))
    .map((translation) => ({ ...translation, id: EXTRA_ID_OFFSET + translation.id, imported: true }))
  return [...base, ...added].sort((a, b) => a.code.localeCompare(b.code))
}

/** La base (livrée ou complémentaire) qui contient une traduction donnée. */
function dbForTranslation(code: string): BibleDb | null {
  const base = getDb()
  if (base.prepare('SELECT 1 FROM translations WHERE code = ?').get(code)) return { db: base, extra: false }
  const extra = getExtraBibleDb()
  if (extra && extra.prepare('SELECT 1 FROM translations WHERE code = ?').get(code)) return { db: extra, extra: true }
  return null
}

export function listBooks(translationCode: string): BookTreeItem[] {
  const target = dbForTranslation(translationCode)
  if (!target) return []
  const rows = target.db
    .prepare(
      `
      SELECT
        b.id,
        b.book_order AS "order",
        b.name_fr AS nameFr,
        b.name_en AS nameEn,
        b.name_ht AS nameHt,
        b.abbr_fr AS abbrFr,
        b.abbr_en AS abbrEn,
        b.abbr_ht AS abbrHt,
        b.chapter_count AS chapterCount
      FROM books b
      JOIN translations t ON t.id = b.translation_id
      WHERE t.code = ?
      ORDER BY b.book_order
    `,
    )
    .all(translationCode) as BookTreeItem[]
  return target.extra ? rows.map((book) => ({ ...book, id: EXTRA_ID_OFFSET + book.id })) : rows
}

function mapVerseRow(row: Record<string, unknown>, extra = false): VerseResult {
  const offset = extra ? EXTRA_ID_OFFSET : 0
  return {
    id: offset + Number(row.id),
    bookId: offset + Number(row.bookId),
    chapter: Number(row.chapter),
    verse: Number(row.verse),
    text: normalizeVerseText(String(row.text)),
    reference: String(row.reference),
    translationCode: String(row.translationCode),
    bookName: String(row.bookName),
  }
}

export function getChapterVerses(
  translationCode: string,
  bookOrder: number,
  chapter: number,
): VerseResult[] {
  const target = dbForTranslation(translationCode)
  if (!target) return []
  const rows = target.db
    .prepare(
      `
      SELECT
        v.id,
        v.book_id AS bookId,
        v.chapter,
        v.verse,
        v.text,
        printf('%s %d:%d', b.name_fr, v.chapter, v.verse) AS reference,
        t.code AS translationCode,
        b.name_fr AS bookName
      FROM verses v
      JOIN books b ON b.id = v.book_id
      JOIN translations t ON t.id = b.translation_id
      WHERE t.code = ? AND b.book_order = ? AND v.chapter = ?
      ORDER BY v.verse
    `,
    )
    .all(translationCode, bookOrder, chapter) as Record<string, unknown>[]

  return rows.map((row) => mapVerseRow(row, target.extra))
}

export function getVersesByReference(
  translationCode: string,
  parsed: ParsedReference,
): VerseResult[] {
  const target = dbForTranslation(translationCode)
  if (!target) return []
  const rows = target.db
    .prepare(
      `
      SELECT
        v.id,
        v.book_id AS bookId,
        v.chapter,
        v.verse,
        v.text,
        printf('%s %d:%d', b.name_fr, v.chapter, v.verse) AS reference,
        t.code AS translationCode,
        b.name_fr AS bookName
      FROM verses v
      JOIN books b ON b.id = v.book_id
      JOIN translations t ON t.id = b.translation_id
      WHERE t.code = ?
        AND b.book_order = ?
        AND v.chapter = ?
        AND v.verse BETWEEN ? AND ?
      ORDER BY v.verse
    `,
    )
    .all(
      translationCode,
      parsed.bookOrder,
      parsed.chapter,
      parsed.verseStart,
      parsed.verseEnd,
    ) as Record<string, unknown>[]

  return rows.map((row) => mapVerseRow(row, target.extra))
}

export function resolveReference(
  translationCode: string,
  reference: string,
): VerseResult[] | null {
  const parsed = parseReference(reference)
  if (!parsed) return null
  return getVersesByReference(translationCode, parsed)
}

function searchInDb(db: Database.Database, ftsQuery: string, translationCode: string, limit: number, extra: boolean): SearchResult[] {
  const rows = db
    .prepare(
      `
      SELECT
        v.id,
        v.book_id AS bookId,
        v.chapter,
        v.verse,
        v.text,
        printf('%s %d:%d', b.name_fr, v.chapter, v.verse) AS reference,
        t.code AS translationCode,
        b.name_fr AS bookName,
        v.text AS snippet
      FROM verses_fts
      JOIN verses v ON v.id = verses_fts.rowid
      JOIN books b ON b.id = v.book_id
      JOIN translations t ON t.id = b.translation_id
      WHERE verses_fts MATCH ?
        AND t.code = ?
      ORDER BY rank
      LIMIT ?
    `,
    )
    .all(ftsQuery, translationCode, limit) as Record<string, unknown>[]

  return rows.map((row) => ({
    ...mapVerseRow(row, extra),
    snippet: String(row.snippet ?? row.text),
  }))
}

export function searchVerses(
  translationCode: string,
  query: string,
  limit = 30,
): SearchResult[] {
  const trimmed = query.trim()
  if (!trimmed) return []

  if (parseReference(trimmed)) {
    const byRef = resolveReference(translationCode, trimmed) ?? []
    return byRef.map((verse) => ({
      ...verse,
      snippet: verse.text,
    }))
  }

  const ftsQuery = buildFtsQuery(trimmed)
  if (!ftsQuery) return []
  const target = dbForTranslation(translationCode)
  if (!target) return []
  return searchInDb(target.db, ftsQuery, translationCode, limit, target.extra)
}

function buildFtsQuery(query: string): string | null {
  const ftsQuery = query
    .split(/[^\p{L}\p{N}\p{M}]+/u)
    .filter(Boolean)
    .map((term) => `"${term}"*`)
    .join(' AND ')
  return ftsQuery || null
}

export function searchVersesAll(query: string, limit = 30): SearchResult[] {
  const trimmed = query.trim()
  if (!trimmed) return []

  if (parseReference(trimmed)) {
    const results: SearchResult[] = []
    for (const translation of listTranslations()) {
      const byRef = resolveReference(translation.code, trimmed) ?? []
      for (const verse of byRef) {
        results.push({ ...verse, snippet: verse.text })
      }
    }
    return results.slice(0, limit)
  }

  const ftsQuery = buildFtsQuery(trimmed)
  if (!ftsQuery) return []

  const searchAll = (db: Database.Database) =>
    db
      .prepare(
        `
        SELECT
          v.id,
          v.book_id AS bookId,
          v.chapter,
          v.verse,
          v.text,
          printf('%s %d:%d', b.name_fr, v.chapter, v.verse) AS reference,
          t.code AS translationCode,
          b.name_fr AS bookName,
          v.text AS snippet
        FROM verses_fts
        JOIN verses v ON v.id = verses_fts.rowid
        JOIN books b ON b.id = v.book_id
        JOIN translations t ON t.id = b.translation_id
        WHERE verses_fts MATCH ?
        ORDER BY rank
        LIMIT ?
      `,
      )
      .all(ftsQuery, limit) as Record<string, unknown>[]

  const baseRows = searchAll(getDb())
  const extraDb = getExtraBibleDb()
  const extraRows = extraDb ? searchAll(extraDb) : []
  const toResult = (row: Record<string, unknown>, extra: boolean): SearchResult => ({
    ...mapVerseRow(row, extra),
    snippet: String(row.snippet ?? row.text),
  })
  const merged: SearchResult[] = []
  for (let index = 0; index < Math.max(baseRows.length, extraRows.length) && merged.length < limit; index += 1) {
    if (baseRows[index]) merged.push(toResult(baseRows[index], false))
    if (extraRows[index] && merged.length < limit) merged.push(toResult(extraRows[index], true))
  }
  return merged
}

export function toVersePayload(verse: VerseResult) {
  const book = CANONICAL_BOOKS.find((item) => item.nameFr === verse.bookName)
  return {
    reference: verse.reference,
    text: normalizeVerseText(verse.text),
    translationCode: verse.translationCode,
    bookId: verse.bookId,
    chapter: verse.chapter,
    verse: verse.verse,
  }
}

export function formatRangeReference(
  verses: VerseResult[],
  parsed: ParsedReference,
): string {
  const book = CANONICAL_BOOKS.find((item) => item.order === parsed.bookOrder)
  if (!book || verses.length === 0) return verses[0]?.reference ?? ''
  return formatReference(book, parsed.chapter, parsed.verseStart, parsed.verseEnd)
}
