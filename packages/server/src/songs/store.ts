import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import Database from 'better-sqlite3'
import {
  buildSongSlides,
  DEFAULT_LINES_PER_SLIDE,
  parseArrangement,
  parseSongFile,
  type Song,
  type SongbookEntry,
  type SongInput,
  type SongSummary,
} from '@verse-cast/shared'
import { getSongsDatabasePath } from '../paths.js'

interface SongRow {
  id: string
  title: string
  author: string | null
  copyright: string | null
  ccli: string | null
  lyrics: string
  arrangement: string
  lines_per_slide: number
  created_at: string
  updated_at: string
  timings: string | null
  /** Numéro dans le recueil consulté, ajouté par la requête. */
  number?: number | null
  books?: string | null
}

/** Filtre de recueil : les chants qui n'en ont aucun. */
const NO_SONGBOOK = 'aucun'
const UNFILED = 'NOT EXISTS (SELECT 1 FROM songbook_songs WHERE song_id = s.id)'

export class SongInvalidError extends Error {
  override name = 'SongInvalidError'
}

let dbInstance: Database.Database | null = null

/** Bibliothèque de l'église, séparée de la base biblique qui est remplacée à chaque mise à jour. */
export function getSongsDb(): Database.Database {
  if (dbInstance) return dbInstance
  const path = getSongsDatabasePath()
  mkdirSync(dirname(path), { recursive: true })
  const db = new Database(path)
  db.exec(`
    CREATE TABLE IF NOT EXISTS songs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      author TEXT,
      copyright TEXT,
      ccli TEXT,
      lyrics TEXT NOT NULL,
      arrangement TEXT NOT NULL DEFAULT '',
      lines_per_slide INTEGER NOT NULL DEFAULT ${DEFAULT_LINES_PER_SLIDE},
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS songs_fts USING fts5(
      id UNINDEXED,
      title,
      author,
      lyrics,
      tokenize='unicode61 remove_diacritics 2'
    );

    CREATE TABLE IF NOT EXISTS song_uses (
      song_id TEXT NOT NULL,
      title TEXT NOT NULL,
      author TEXT,
      copyright TEXT,
      ccli TEXT,
      used_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS song_uses_by_song ON song_uses (song_id, used_at);

    CREATE TABLE IF NOT EXISTS songbooks (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      abbreviation TEXT,
      description TEXT,
      language TEXT,
      source TEXT NOT NULL DEFAULT 'local',
      source_guid TEXT,
      source_file TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS songbook_songs (
      songbook_id TEXT NOT NULL,
      song_id TEXT NOT NULL,
      number INTEGER,
      added_at TEXT NOT NULL,
      PRIMARY KEY (songbook_id, song_id)
    );

    CREATE INDEX IF NOT EXISTS songbook_songs_by_song ON songbook_songs (song_id);
    CREATE INDEX IF NOT EXISTS songbook_songs_by_book ON songbook_songs (songbook_id, number);
  `)
  const columns = db.pragma('table_info(songs)') as Array<{ name: string }>
  if (!columns.some((column) => column.name === 'timings')) db.exec('ALTER TABLE songs ADD COLUMN timings TEXT')
  db.prepare("UPDATE songbooks SET source = 'catalog' WHERE source NOT IN ('local', 'catalog')").run()
  dbInstance = db
  return db
}

export function closeSongsDb(): void {
  dbInstance?.close()
  dbInstance = null
}

function toSong(row: SongRow): Song {
  return {
    id: row.id,
    title: row.title,
    author: row.author ?? undefined,
    copyright: row.copyright ?? undefined,
    ccli: row.ccli ?? undefined,
    lyrics: row.lyrics,
    arrangement: parseArrangement(row.arrangement),
    linesPerSlide: row.lines_per_slide,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...(row.timings ? { timings: JSON.parse(row.timings) as SongInput['timings'] } : {}),
  }
}

/** Début des paroles, gardé en mémoire : découper des milliers de chants à chaque liste bloquait le serveur. */
const excerpts = new Map<string, { updatedAt: string; text: string }>()

function excerptOf(row: SongRow): string {
  const known = excerpts.get(row.id)
  if (known?.updatedAt === row.updated_at) return known.text
  const text = buildSongSlides(toSong(row))[0]?.text.replaceAll('\n', ' / ') ?? ''
  excerpts.set(row.id, { updatedAt: row.updated_at, text })
  return text
}

function toSummaries(rows: SongRow[]): SongSummary[] {
  const usage = new Map(
    (
      getSongsDb().prepare('SELECT song_id AS id, COUNT(*) AS uses, MAX(used_at) AS lastUsedAt FROM song_uses GROUP BY song_id').all() as Array<{
        id: string
        uses: number
        lastUsedAt: number
      }>
    ).map((item) => [item.id, item]),
  )
  return rows.map((row) => toSummary(row, usage.get(row.id)))
}

function toSummary(row: SongRow, usage?: { uses: number; lastUsedAt: number }): SongSummary {
  return {
    id: row.id,
    title: row.title,
    author: row.author ?? undefined,
    excerpt: excerptOf(row),
    ...(typeof row.number === 'number' ? { number: row.number } : {}),
    ...(row.books ? { books: row.books } : {}),
    uses: usage?.uses ?? 0,
    lastUsedAt: usage?.lastUsedAt,
  }
}

function assertPlayable(input: SongInput): void {
  if (!input.title.trim()) throw new SongInvalidError('Indiquez un titre pour le chant.')
  if (buildSongSlides(input).length === 0) {
    throw new SongInvalidError('Ce chant ne contient aucune parole à afficher.')
  }
}

function writeSong(song: Song): Song {
  const db = getSongsDb()
  db.transaction(() => {
    db.prepare(
      `
      INSERT INTO songs (id, title, author, copyright, ccli, lyrics, arrangement, lines_per_slide, created_at, updated_at, timings)
      VALUES (@id, @title, @author, @copyright, @ccli, @lyrics, @arrangement, @linesPerSlide, @createdAt, @updatedAt, @timings)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        author = excluded.author,
        copyright = excluded.copyright,
        ccli = excluded.ccli,
        lyrics = excluded.lyrics,
        arrangement = excluded.arrangement,
        lines_per_slide = excluded.lines_per_slide,
        updated_at = excluded.updated_at,
        timings = excluded.timings
    `,
    ).run({
      ...song,
      author: song.author ?? null,
      copyright: song.copyright ?? null,
      ccli: song.ccli ?? null,
      arrangement: song.arrangement.join(', '),
      timings: song.timings?.length ? JSON.stringify(song.timings) : null,
    })
    db.prepare('DELETE FROM songs_fts WHERE id = ?').run(song.id)
    db.prepare('INSERT INTO songs_fts (id, title, author, lyrics) VALUES (?, ?, ?, ?)').run(
      song.id,
      song.title,
      song.author ?? '',
      song.lyrics,
    )
  })()
  return song
}

const clean = (value: string | undefined) => value?.trim() || undefined

export function normalizeSongInput(input: SongInput): SongInput {
  assertPlayable(input)
  return {
    title: input.title.trim(),
    author: clean(input.author),
    copyright: clean(input.copyright),
    ccli: clean(input.ccli),
    lyrics: input.lyrics.trim(),
    arrangement: input.arrangement,
    linesPerSlide: input.linesPerSlide,
    ...(input.timings?.length ? { timings: input.timings } : {}),
  }
}

export function songbookIdsForSong(songId: string): string[] {
  return (
    getSongsDb().prepare('SELECT songbook_id FROM songbook_songs WHERE song_id = ? ORDER BY added_at, songbook_id').all(songId) as Array<{
      songbook_id: string
    }>
  ).map((row) => row.songbook_id)
}

/** Recueils d'un chant avec son numéro, du premier rangement au dernier. */
export function songbookEntries(songId: string): SongbookEntry[] {
  const rows = getSongsDb()
    .prepare('SELECT sb.name, sb.abbreviation, ss.number FROM songbook_songs ss JOIN songbooks sb ON sb.id = ss.songbook_id WHERE ss.song_id = ? ORDER BY ss.added_at, ss.songbook_id')
    .all(songId) as Array<{ name: string; abbreviation: string | null; number: number | null }>
  return rows.map(({ name, abbreviation, number }) => ({ name, abbreviation: abbreviation || undefined, number: number ?? undefined }))
}

export function findSongByTitleAndLyrics(title: string, lyrics: string): string | null {
  const row = getSongsDb().prepare('SELECT id FROM songs WHERE title = ? AND lyrics = ?').get(title, lyrics) as { id: string } | undefined
  return row?.id ?? null
}

export function getSong(id: string): Song | null {
  const row = getSongsDb().prepare('SELECT * FROM songs WHERE id = ?').get(id) as SongRow | undefined
  return row ? { ...toSong(row), songbookIds: songbookIdsForSong(id) } : null
}

const titles = new Intl.Collator('fr', { numeric: true })
const byTitle = (a: SongSummary, b: SongSummary) => titles.compare(a.title, b.title)

export const countUnfiledSongs = (): number =>
  (getSongsDb().prepare(`SELECT COUNT(*) AS count FROM songs s WHERE ${UNFILED}`).get() as { count: number }).count

export function listSongs(query = '', songbookId?: string | null): SongSummary[] {
  const db = getSongsDb()
  // Dans un recueil, un nombre désigne d'abord le numéro du chant.
  if (songbookId && /^\d+$/.test(query.trim())) {
    const numbered = listSongs('', songbookId).filter((song) => String(song.number ?? '').startsWith(query.trim()))
    if (numbered.length > 0) return numbered
  }
  const terms = query.split(/[^\p{L}\p{N}\p{M}]+/u).filter(Boolean)
  if (terms.length > 0) {
    const match = terms.map((term) => `"${term}"*`).join(' AND ')
    const unfiled = songbookId === NO_SONGBOOK
    const rows = songbookId && !unfiled
      ? (db
          .prepare(
            `
            SELECT s.*, ss.number AS number FROM songs_fts
            JOIN songs s ON s.id = songs_fts.id
            JOIN songbook_songs ss ON ss.song_id = s.id AND ss.songbook_id = ?
            WHERE songs_fts MATCH ?
            ORDER BY bm25(songs_fts, 0, 10, 4, 1)
            LIMIT 500
          `,
          )
          .all(songbookId, match) as SongRow[])
      : (db
          .prepare(
            `
            SELECT s.*, (
              SELECT GROUP_CONCAT(COALESCE(NULLIF(sb.abbreviation, ''), sb.name) || COALESCE(' ' || ss.number, ''), ' · ')
              FROM songbook_songs ss JOIN songbooks sb ON sb.id = ss.songbook_id
              WHERE ss.song_id = s.id
            ) AS books FROM songs_fts
            JOIN songs s ON s.id = songs_fts.id
            WHERE songs_fts MATCH ? ${unfiled ? `AND ${UNFILED}` : ''}
            ORDER BY bm25(songs_fts, 0, 10, 4, 1)
            LIMIT 500
          `,
          )
          .all(match) as SongRow[])
    return toSummaries(rows)
  }
  if (songbookId === NO_SONGBOOK) {
    return toSummaries(db.prepare(`SELECT * FROM songs s WHERE ${UNFILED}`).all() as SongRow[]).sort(byTitle)
  }
  if (songbookId) {
    const rows = db
      .prepare(
        `
        SELECT s.*, ss.number AS number FROM songs s
        JOIN songbook_songs ss ON ss.song_id = s.id
        WHERE ss.songbook_id = ?
        ORDER BY (ss.number IS NULL), ss.number, s.title COLLATE NOCASE
      `,
      )
      .all(songbookId) as SongRow[]
    return toSummaries(rows)
  }
  return toSummaries(db.prepare('SELECT * FROM songs').all() as SongRow[]).sort(byTitle)
}

export function createSong(input: SongInput): Song {
  const now = new Date().toISOString()
  const song = writeSong({ ...normalizeSongInput(input), id: `song-${randomUUID()}`, createdAt: now, updatedAt: now })
  return { ...song, songbookIds: [] }
}

export function updateSong(id: string, input: SongInput): Song | null {
  const current = getSong(id)
  if (!current) return null
  const song = writeSong({
    ...normalizeSongInput(input),
    // L'éditeur ne connaît pas le minutage : il est gardé.
    ...(input.timings || current.timings ? { timings: input.timings ?? current.timings } : {}),
    id,
    createdAt: current.createdAt,
    updatedAt: new Date().toISOString(),
  })
  return { ...song, songbookIds: songbookIdsForSong(id) }
}

/**
 * Ajoute un chant venu d'un autre poste et renvoie son identifiant local.
 * Un chant déjà présent n'est jamais écrasé.
 */
export function adoptSong(id: string, input: SongInput): string {
  if (getSong(id)) return id
  const song = normalizeSongInput(input)
  const twin = getSongsDb()
    .prepare('SELECT id FROM songs WHERE title = ? AND lyrics = ?')
    .get(song.title, song.lyrics) as { id: string } | undefined
  if (twin) return twin.id
  const now = new Date().toISOString()
  writeSong({ ...song, id, createdAt: now, updatedAt: now })
  return id
}

export function deleteSong(id: string): boolean {
  const db = getSongsDb()
  excerpts.delete(id)
  return db.transaction(() => {
    db.prepare('DELETE FROM songs_fts WHERE id = ?').run(id)
    db.prepare('DELETE FROM songbook_songs WHERE song_id = ?').run(id)
    return db.prepare('DELETE FROM songs WHERE id = ?').run(id).changes > 0
  })()
}

export interface SongImportReport {
  imported: Song[]
  duplicates: string[]
  errors: Array<{ filename: string; error: string }>
}

export function importSongs(files: Array<{ filename: string; content: string }>): SongImportReport {
  return importSongInputs(files.map(({ filename, content }) => ({ filename, read: () => parseSongFile(filename, content) })))
}

export function importSongInputs(files: Array<{ filename: string; read: () => SongInput }>): SongImportReport {
  const report: SongImportReport = { imported: [], duplicates: [], errors: [] }
  const exists = getSongsDb().prepare('SELECT 1 FROM songs WHERE title = ? AND lyrics = ?')
  for (const { filename, read } of files) {
    try {
      const input = normalizeSongInput(read())
      if (exists.get(input.title, input.lyrics)) report.duplicates.push(input.title)
      else report.imported.push(createSong(input))
    } catch (error) {
      report.errors.push({ filename, error: error instanceof Error ? error.message : 'Fichier illisible.' })
    }
  }
  return report
}
