import { existsSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import Database from 'better-sqlite3'
import { getBookByOrder, type Translation } from '@verse-cast/shared'
import { getExtraBibleDatabasePath } from '../paths.js'
import type { VpcBible } from '../vpc/bible.js'

export interface ExtraTranslation extends Translation {
  copyright?: string
  sourceFile?: string
  sourceGuid?: string
  importedAt?: string
}

interface ExtraTranslationRow {
  id: number
  code: string
  name: string
  language: string
  copyright: string | null
  source_file: string | null
  source_guid: string | null
  imported_at: string | null
}

let extraDb: Database.Database | null = null

function ensureSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS translations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      language TEXT NOT NULL,
      copyright TEXT,
      source TEXT,
      source_file TEXT,
      source_guid TEXT,
      imported_at TEXT
    );

    CREATE TABLE IF NOT EXISTS books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      translation_id INTEGER NOT NULL,
      book_order INTEGER NOT NULL,
      name_fr TEXT NOT NULL,
      name_en TEXT NOT NULL,
      name_ht TEXT NOT NULL,
      abbr_fr TEXT NOT NULL,
      abbr_en TEXT NOT NULL,
      abbr_ht TEXT NOT NULL,
      chapter_count INTEGER NOT NULL,
      UNIQUE (translation_id, book_order)
    );

    CREATE TABLE IF NOT EXISTS verses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id INTEGER NOT NULL,
      chapter INTEGER NOT NULL,
      verse INTEGER NOT NULL,
      text TEXT NOT NULL,
      UNIQUE (book_id, chapter, verse)
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS verses_fts USING fts5(
      text,
      reference,
      translation_code,
      content='',
      contentless_delete=1,
      tokenize='unicode61 remove_diacritics 2'
    );
  `)
  db.prepare("UPDATE translations SET source = 'catalog' WHERE source IS NOT NULL AND source <> 'catalog'").run()
  migrateFts(db)
}

/** Les premières bases importées stockaient le texte dans l'index : on allège en index sans contenu. */
function migrateFts(db: Database.Database): void {
  const row = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'verses_fts'").get() as { sql: string | null } | undefined
  if (!row?.sql || (row.sql.includes("content=''") && row.sql.includes('contentless_delete'))) return
  db.exec('DROP TABLE verses_fts')
  db.exec(`
    CREATE VIRTUAL TABLE verses_fts USING fts5(
      text,
      reference,
      translation_code,
      content='',
      contentless_delete=1,
      tokenize='unicode61 remove_diacritics 2'
    );
  `)
  const rows = db
    .prepare(
      `SELECT v.id, v.text, b.name_fr AS nameFr, v.chapter, v.verse, t.code
       FROM verses v
       JOIN books b ON b.id = v.book_id
       JOIN translations t ON t.id = b.translation_id`,
    )
    .all() as Array<{ id: number; text: string; nameFr: string; chapter: number; verse: number; code: string }>
  const insert = db.prepare('INSERT INTO verses_fts (rowid, text, reference, translation_code) VALUES (?, ?, ?, ?)')
  db.transaction(() => {
    for (const verse of rows) insert.run(verse.id, verse.text, `${verse.nameFr} ${verse.chapter}:${verse.verse}`, verse.code)
  })()
  db.exec('VACUUM')
}

function deleteTranslationRows(db: Database.Database, translationId: number): void {
  const ids = db
    .prepare('SELECT v.id FROM verses v JOIN books b ON b.id = v.book_id WHERE b.translation_id = ?')
    .all(translationId) as Array<{ id: number }>
  const removeFts = db.prepare('DELETE FROM verses_fts WHERE rowid = ?')
  for (const row of ids) removeFts.run(row.id)
  db.prepare('DELETE FROM verses WHERE book_id IN (SELECT id FROM books WHERE translation_id = ?)').run(translationId)
  db.prepare('DELETE FROM books WHERE translation_id = ?').run(translationId)
  db.prepare('DELETE FROM translations WHERE id = ?').run(translationId)
}

/** Base complémentaire, créée au premier import. `null` tant qu'aucune traduction n'a été ajoutée. */
export function getExtraBibleDb(): Database.Database | null {
  if (extraDb) return extraDb
  const path = getExtraBibleDatabasePath()
  if (!existsSync(path)) return null
  extraDb = new Database(path)
  ensureSchema(extraDb)
  return extraDb
}

function getExtraBibleDbWritable(): Database.Database {
  if (extraDb) return extraDb
  const path = getExtraBibleDatabasePath()
  mkdirSync(dirname(path), { recursive: true })
  extraDb = new Database(path)
  ensureSchema(extraDb)
  return extraDb
}

export function closeExtraBibleDb(): void {
  extraDb?.close()
  extraDb = null
}

function toExtraTranslation(row: ExtraTranslationRow): ExtraTranslation {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    language: row.language,
    imported: true,
    copyright: row.copyright ?? undefined,
    sourceFile: row.source_file ?? undefined,
    sourceGuid: row.source_guid ?? undefined,
    importedAt: row.imported_at ?? undefined,
  }
}

export function listExtraTranslations(): ExtraTranslation[] {
  const db = getExtraBibleDb()
  if (!db) return []
  return (db.prepare('SELECT * FROM translations ORDER BY code').all() as ExtraTranslationRow[]).map(toExtraTranslation)
}

export function findExtraTranslationBySource(filename: string, guid?: string): ExtraTranslation | null {
  const db = getExtraBibleDb()
  if (!db) return null
  const row = db
    .prepare(
      `SELECT * FROM translations
       WHERE lower(source_file) = lower(?) ${guid ? 'OR source_guid = ?' : ''}
       ORDER BY id LIMIT 1`,
    )
    .get(...(guid ? [filename, guid] : [filename])) as ExtraTranslationRow | undefined
  return row ? toExtraTranslation(row) : null
}

export function findExtraTranslationByCode(code: string): ExtraTranslation | null {
  const db = getExtraBibleDb()
  if (!db) return null
  const row = db.prepare('SELECT * FROM translations WHERE code = ?').get(code) as ExtraTranslationRow | undefined
  return row ? toExtraTranslation(row) : null
}

export function removeExtraTranslation(code: string): boolean {
  const db = getExtraBibleDb()
  if (!db) return false
  return db.transaction(() => {
    const row = db.prepare('SELECT id FROM translations WHERE code = ?').get(code) as { id: number } | undefined
    if (!row) return false
    deleteTranslationRows(db, row.id)
    return true
  })()
}

export interface SaveBibleResult {
  status: 'imported' | 'updated'
  code: string
  name: string
  language: string
  books: number
  verses: number
}

/** Enregistre une traduction importée dans la base complémentaire (remplace une version précédente). */
export function saveImportedBible(bible: VpcBible, code: string, filename: string): SaveBibleResult {
  const db = getExtraBibleDbWritable()
  const now = new Date().toISOString()
  return db.transaction(() => {
    const previous = db
      .prepare(
        `SELECT * FROM translations
         WHERE lower(source_file) = lower(?) ${bible.sourceGuid ? 'OR source_guid = ?' : ''} OR code = ?
         ORDER BY id LIMIT 1`,
      )
      .get(...(bible.sourceGuid ? [filename, bible.sourceGuid, code] : [filename, code])) as ExtraTranslationRow | undefined
    const finalCode = previous?.code ?? code
    const status: SaveBibleResult['status'] = previous ? 'updated' : 'imported'
    if (previous) deleteTranslationRows(db, previous.id)
    const inserted = db
      .prepare(
        `INSERT INTO translations (code, name, language, copyright, source, source_file, source_guid, imported_at)
         VALUES (?, ?, ?, ?, 'catalog', ?, ?, ?)`,
      )
      .run(finalCode, bible.name, bible.language, bible.copyright ?? null, filename, bible.sourceGuid ?? null, now)
    const translationId = Number(inserted.lastInsertRowid)

    const insertBook = db.prepare(
      `INSERT INTO books (translation_id, book_order, name_fr, name_en, name_ht, abbr_fr, abbr_en, abbr_ht, chapter_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    const insertVerse = db.prepare('INSERT INTO verses (book_id, chapter, verse, text) VALUES (?, ?, ?, ?)')
    const insertFts = db.prepare('INSERT INTO verses_fts (rowid, text, reference, translation_code) VALUES (?, ?, ?, ?)')
    let verseCount = 0
    let bookCount = 0
    for (const book of bible.books) {
      const canonical = getBookByOrder(book.order)
      if (!canonical) continue
      const bookResult = insertBook.run(
        translationId,
        canonical.order,
        canonical.nameFr,
        canonical.nameEn,
        canonical.nameHt,
        canonical.abbrFr,
        canonical.abbrEn,
        canonical.abbrHt,
        book.chapterCount,
      )
      const bookId = Number(bookResult.lastInsertRowid)
      bookCount += 1
      for (const chapter of book.chapters) {
        for (const verse of chapter.verses) {
          const verseResult = insertVerse.run(bookId, chapter.number, verse.number, verse.text)
          const rowId = Number(verseResult.lastInsertRowid)
          insertFts.run(rowId, verse.text, `${canonical.nameFr} ${chapter.number}:${verse.number}`, finalCode)
          verseCount += 1
        }
      }
    }
    return { status, code: finalCode, name: bible.name, language: bible.language, books: bookCount, verses: verseCount }
  })()
}
