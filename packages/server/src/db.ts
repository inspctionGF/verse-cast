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

const DB_PATH = getDatabasePath()

let dbInstance: Database.Database | null = null

export function getDb(): Database.Database {
  if (!dbInstance) {
    if (!existsSync(DB_PATH)) {
      throw new Error(
        `Base biblique introuvable : ${DB_PATH}. Exécutez "npm run db:import" d'abord.`,
      )
    }
    dbInstance = new Database(DB_PATH, { readonly: true, fileMustExist: true })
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
  return db
    .prepare('SELECT id, code, name, language FROM translations ORDER BY code')
    .all() as Translation[]
}

export function listBooks(translationCode: string): BookTreeItem[] {
  const db = getDb()
  return db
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
}

function mapVerseRow(row: Record<string, unknown>): VerseResult {
  return {
    id: Number(row.id),
    bookId: Number(row.bookId),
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
  const db = getDb()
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
        b.name_fr AS bookName
      FROM verses v
      JOIN books b ON b.id = v.book_id
      JOIN translations t ON t.id = b.translation_id
      WHERE t.code = ? AND b.book_order = ? AND v.chapter = ?
      ORDER BY v.verse
    `,
    )
    .all(translationCode, bookOrder, chapter) as Record<string, unknown>[]

  return rows.map(mapVerseRow)
}

export function getVersesByReference(
  translationCode: string,
  parsed: ParsedReference,
): VerseResult[] {
  const db = getDb()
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

  return rows.map(mapVerseRow)
}

export function resolveReference(
  translationCode: string,
  reference: string,
): VerseResult[] | null {
  const parsed = parseReference(reference)
  if (!parsed) return null
  return getVersesByReference(translationCode, parsed)
}

export function searchVerses(
  translationCode: string,
  query: string,
  limit = 30,
): SearchResult[] {
  const db = getDb()
  const trimmed = query.trim()
  if (!trimmed) return []

  if (parseReference(trimmed)) {
    const byRef = resolveReference(translationCode, trimmed) ?? []
    return byRef.map((verse) => ({
      ...verse,
      snippet: verse.text,
    }))
  }

  const ftsQuery = trimmed
    .split(/\s+/)
    .filter(Boolean)
    .map((term) => `${term.replace(/[^\p{L}\p{N}]/gu, '')}*`)
    .filter(Boolean)
    .join(' AND ')

  if (!ftsQuery) return []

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
    ...mapVerseRow(row),
    snippet: String(row.snippet ?? row.text),
  }))
}

function buildFtsQuery(query: string): string | null {
  const ftsQuery = query
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((term) => `${term.replace(/[^\p{L}\p{N}]/gu, '')}*`)
    .filter(Boolean)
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

  const db = getDb()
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
      ORDER BY rank
      LIMIT ?
    `,
    )
    .all(ftsQuery, limit) as Record<string, unknown>[]

  return rows.map((row) => ({
    ...mapVerseRow(row),
    snippet: String(row.snippet ?? row.text),
  }))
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
