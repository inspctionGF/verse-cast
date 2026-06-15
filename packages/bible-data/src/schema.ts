import type Database from 'better-sqlite3'

export function createSchema(db: Database.Database): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS translations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      language TEXT NOT NULL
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
      FOREIGN KEY (translation_id) REFERENCES translations(id),
      UNIQUE (translation_id, book_order)
    );

    CREATE TABLE IF NOT EXISTS verses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id INTEGER NOT NULL,
      chapter INTEGER NOT NULL,
      verse INTEGER NOT NULL,
      text TEXT NOT NULL,
      FOREIGN KEY (book_id) REFERENCES books(id),
      UNIQUE (book_id, chapter, verse)
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS verses_fts USING fts5(
      text,
      reference,
      translation_code,
      content='',
      tokenize='unicode61 remove_diacritics 2'
    );
  `)
}

export function recreateFtsIndex(db: Database.Database): void {
  db.exec(`
    DROP TABLE IF EXISTS verses_fts;
    CREATE VIRTUAL TABLE verses_fts USING fts5(
      text,
      reference,
      translation_code,
      content='',
      tokenize='unicode61 remove_diacritics 2'
    );
  `)
}

export function clearData(db: Database.Database): void {
  db.exec(`
    DELETE FROM verses;
    DELETE FROM books;
    DELETE FROM translations;
  `)
  recreateFtsIndex(db)
}

export interface InsertTranslation {
  code: string
  name: string
  language: string
}

export interface InsertBook {
  bookOrder: number
  nameFr: string
  nameEn: string
  nameHt: string
  abbrFr: string
  abbrEn: string
  abbrHt: string
  chapterCount: number
}

export interface InsertVerse {
  bookOrder: number
  chapter: number
  verse: number
  text: string
  reference: string
}

export function insertTranslation(db: Database.Database, translation: InsertTranslation): number {
  const result = db
    .prepare('INSERT INTO translations (code, name, language) VALUES (?, ?, ?)')
    .run(translation.code, translation.name, translation.language)
  return Number(result.lastInsertRowid)
}

export function insertBooks(
  db: Database.Database,
  translationId: number,
  books: InsertBook[],
): Map<number, number> {
  const bookIdByOrder = new Map<number, number>()
  const stmt = db.prepare(`
    INSERT INTO books (
      translation_id, book_order, name_fr, name_en, name_ht,
      abbr_fr, abbr_en, abbr_ht, chapter_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)

  for (const book of books) {
    const result = stmt.run(
      translationId,
      book.bookOrder,
      book.nameFr,
      book.nameEn,
      book.nameHt,
      book.abbrFr,
      book.abbrEn,
      book.abbrHt,
      book.chapterCount,
    )
    bookIdByOrder.set(book.bookOrder, Number(result.lastInsertRowid))
  }

  return bookIdByOrder
}

export function insertVerses(
  db: Database.Database,
  translationCode: string,
  bookIdByOrder: Map<number, number>,
  verses: InsertVerse[],
): void {
  const verseStmt = db.prepare(`
    INSERT INTO verses (book_id, chapter, verse, text) VALUES (?, ?, ?, ?)
  `)
  const ftsStmt = db.prepare(`
    INSERT INTO verses_fts (rowid, text, reference, translation_code) VALUES (?, ?, ?, ?)
  `)

  const insertMany = db.transaction((items: InsertVerse[]) => {
    for (const item of items) {
      const bookId = bookIdByOrder.get(item.bookOrder)
      if (!bookId) continue

      const result = verseStmt.run(bookId, item.chapter, item.verse, item.text)
      const rowId = Number(result.lastInsertRowid)
      ftsStmt.run(rowId, item.text, item.reference, translationCode)
    }
  })

  insertMany(verses)
}
