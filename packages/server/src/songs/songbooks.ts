import { randomUUID } from 'node:crypto'
import type { Songbook, SongbookImportResult, SongbookInput, SongCollection, SongInput } from '@verse-cast/shared'
import { createSong, getSongsDb, normalizeSongInput, SongInvalidError } from './store.js'
import { parseVpcSongbook } from '../vpc/songbook.js'
import { readSongCollection } from './collection.js'

export class SongbookInvalidError extends Error {
  override name = 'SongbookInvalidError'
}

interface SongbookRow {
  id: string
  name: string
  abbreviation: string | null
  description: string | null
  language: string | null
  source: string
  source_guid: string | null
  source_file: string | null
  created_at: string
  updated_at: string
  song_count: number
}

const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()

const clean = (value: string | undefined, max: number): string | undefined => {
  const trimmed = value?.replace(/\s+/g, ' ').trim()
  return trimmed ? trimmed.slice(0, max) : undefined
}

function toSongbook(row: SongbookRow): Songbook {
  return {
    id: row.id,
    name: row.name,
    abbreviation: row.abbreviation ?? undefined,
    description: row.description ?? undefined,
    language: row.language ?? undefined,
    source: row.source === 'catalog' ? 'catalog' : 'local',
    sourceGuid: row.source_guid ?? undefined,
    sourceFile: row.source_file ?? undefined,
    songCount: row.song_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

const SELECT_SONGBOOK = `
  SELECT sb.*, (SELECT COUNT(*) FROM songbook_songs ss WHERE ss.songbook_id = sb.id) AS song_count
  FROM songbooks sb
`

export function listSongbooks(): Songbook[] {
  return (getSongsDb().prepare(`${SELECT_SONGBOOK} ORDER BY sb.name COLLATE NOCASE`).all() as SongbookRow[]).map(toSongbook)
}

export function getSongbook(id: string): Songbook | null {
  const row = getSongsDb().prepare(`${SELECT_SONGBOOK} WHERE sb.id = ?`).get(id) as SongbookRow | undefined
  return row ? toSongbook(row) : null
}

function findSongbookByName(name: string, excludeId?: string): Songbook | null {
  const wanted = fold(name)
  return listSongbooks().find((book) => book.id !== excludeId && fold(book.name) === wanted) ?? null
}

function normalizeSongbookInput(input: SongbookInput, excludeId?: string): Required<Pick<SongbookInput, 'name'>> & Omit<SongbookInput, 'name'> {
  const name = clean(input.name, 200)
  if (!name) throw new SongbookInvalidError('Indiquez un nom pour le recueil.')
  if (findSongbookByName(name, excludeId)) throw new SongbookInvalidError('Un recueil porte déjà ce nom.')
  return {
    name,
    abbreviation: clean(input.abbreviation, 20),
    description: clean(input.description, 500),
    language: clean(input.language, 10),
  }
}

export function createSongbook(input: SongbookInput): Songbook {
  const normalized = normalizeSongbookInput(input)
  const now = new Date().toISOString()
  const id = `songbook-${randomUUID()}`
  getSongsDb()
    .prepare(
      `INSERT INTO songbooks (id, name, abbreviation, description, language, source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'local', ?, ?)`,
    )
    .run(id, normalized.name, normalized.abbreviation ?? null, normalized.description ?? null, normalized.language ?? null, now, now)
  return getSongbook(id)!
}

export function updateSongbook(id: string, input: SongbookInput): Songbook | null {
  const current = getSongbook(id)
  if (!current) return null
  const normalized = normalizeSongbookInput(input, id)
  getSongsDb()
    .prepare('UPDATE songbooks SET name = ?, abbreviation = ?, description = ?, language = ?, updated_at = ? WHERE id = ?')
    .run(
      normalized.name,
      normalized.abbreviation ?? null,
      normalized.description ?? null,
      normalized.language ?? null,
      new Date().toISOString(),
      id,
    )
  return getSongbook(id)
}

export function deleteSongbook(id: string): boolean {
  const db = getSongsDb()
  return db.transaction(() => {
    db.prepare('DELETE FROM songbook_songs WHERE songbook_id = ?').run(id)
    return db.prepare('DELETE FROM songbooks WHERE id = ?').run(id).changes > 0
  })()
}

function nextNumber(songbookId: string): number {
  const row = getSongsDb().prepare('SELECT COALESCE(MAX(number), 0) AS maximum FROM songbook_songs WHERE songbook_id = ?').get(songbookId) as { maximum: number }
  return row.maximum + 1
}

function linkSong(songbookId: string, songId: string, number: number, addedAt: string): boolean {
  const db = getSongsDb()
  const exists = db.prepare('SELECT 1 FROM songbook_songs WHERE songbook_id = ? AND song_id = ?').get(songbookId, songId)
  if (exists) return false
  db.prepare('INSERT INTO songbook_songs (songbook_id, song_id, number, added_at) VALUES (?, ?, ?, ?)').run(songbookId, songId, number, addedAt)
  return true
}

export function addSongsToSongbook(songbookId: string, songIds: string[]): { songbook: Songbook; added: number; already: number } | null {
  const db = getSongsDb()
  const songbook = getSongbook(songbookId)
  if (!songbook) return null
  const unique = [...new Set(songIds)]
  return db.transaction(() => {
    let added = 0
    let already = 0
    let number = nextNumber(songbookId)
    const now = new Date().toISOString()
    for (const songId of unique) {
      const song = db.prepare('SELECT 1 FROM songs WHERE id = ?').get(songId)
      if (!song) continue
      if (linkSong(songbookId, songId, number, now)) {
        number += 1
        added += 1
      } else already += 1
    }
    return { songbook: getSongbook(songbookId)!, added, already }
  })()
}

export function removeSongFromSongbook(songbookId: string, songId: string): boolean {
  return getSongsDb().prepare('DELETE FROM songbook_songs WHERE songbook_id = ? AND song_id = ?').run(songbookId, songId).changes > 0
}

export function setSongSongbooks(songId: string, songbookIds: string[]): string[] | null {
  const db = getSongsDb()
  if (!db.prepare('SELECT 1 FROM songs WHERE id = ?').get(songId)) return null
  const wanted = [...new Set(songbookIds)]
  for (const songbookId of wanted) {
    if (!db.prepare('SELECT 1 FROM songbooks WHERE id = ?').get(songbookId)) {
      throw new SongbookInvalidError('Recueil introuvable.')
    }
  }
  return db.transaction(() => {
    const current = (db.prepare('SELECT songbook_id FROM songbook_songs WHERE song_id = ?').all(songId) as Array<{ songbook_id: string }>).map(
      (row) => row.songbook_id,
    )
    const now = new Date().toISOString()
    for (const songbookId of current) {
      if (!wanted.includes(songbookId)) db.prepare('DELETE FROM songbook_songs WHERE songbook_id = ? AND song_id = ?').run(songbookId, songId)
    }
    for (const songbookId of wanted) {
      if (!current.includes(songbookId)) linkSong(songbookId, songId, nextNumber(songbookId), now)
    }
    return wanted
  })()
}

type ImportCounts = Required<Pick<SongbookImportResult, 'imported' | 'linked' | 'alreadyPresent' | 'skipped'>>

/** Ajoute les chants nouveaux et rattache les autres ; sans recueil, un chant connu est seulement compté. */
function importIntoSongbook(songbook: Songbook | null, songs: Array<SongInput & { number?: number }>, now: string): ImportCounts {
  const db = getSongsDb()
  const library = new Map<string, string>()
  for (const row of db.prepare('SELECT id, title, lyrics FROM songs').all() as Array<{ id: string; title: string; lyrics: string }>) {
    library.set(`${row.title}\u0000${row.lyrics}`, row.id)
  }
  const counts: ImportCounts = { imported: 0, linked: 0, alreadyPresent: 0, skipped: [] }
  let next = songbook ? nextNumber(songbook.id) : 0
  const updateNumber = db.prepare('UPDATE songbook_songs SET number = ? WHERE songbook_id = ? AND song_id = ?')
  for (const { number: wanted, ...song } of songs) {
    let input
    try {
      input = normalizeSongInput(song)
    } catch (error) {
      if (!(error instanceof SongInvalidError)) throw error
      counts.skipped.push({ title: song.title, error: error.message })
      continue
    }
    const key = `${input.title}\u0000${input.lyrics}`
    const known = library.get(key)
    const songId = known ?? createSong(input).id
    library.set(key, songId)
    const number = wanted ?? next
    if (songbook ? linkSong(songbook.id, songId, number, now) : !known) {
      counts[known ? 'linked' : 'imported'] += 1
      next = Math.max(next, number + 1)
    } else {
      counts.alreadyPresent += 1
      if (songbook && wanted) {
        updateNumber.run(wanted, songbook.id, songId)
        next = Math.max(next, wanted + 1)
      }
    }
  }
  return counts
}

function importCollection(filename: string, { songbook: input, songs, skipped }: SongCollection): SongbookImportResult {
  return getSongsDb().transaction(() => {
    const existing = input ? findSongbookByName(input.name) : null
    const songbook = existing ?? (input ? createSongbook(input) : null)
    const counts = importIntoSongbook(songbook, songs, new Date().toISOString())
    return {
      filename,
      ...(songbook ? { songbookId: songbook.id, songbookName: songbook.name, songbookCreated: !existing } : {}),
      ...counts,
      skipped: [...skipped, ...counts.skipped],
    }
  })()
}

export function importSongbookFile(filename: string, bytes: Buffer): SongbookImportResult {
  let parsed
  try {
    const collection = readSongCollection(filename, bytes)
    if (collection) return importCollection(filename, collection)
    parsed = parseVpcSongbook(filename, bytes)
  } catch (error) {
    return {
      filename,
      imported: 0,
      linked: 0,
      alreadyPresent: 0,
      error: error instanceof Error ? error.message : 'Fichier illisible.',
    }
  }
  const db = getSongsDb()
  return db.transaction(() => {
    const all = listSongbooks()
    const existing =
      all.find((book) => parsed.sourceGuid && book.sourceGuid === parsed.sourceGuid) ??
      all.find((book) => book.sourceFile && fold(book.sourceFile) === fold(filename)) ??
      all.find((book) => fold(book.name) === fold(parsed.name))
    let songbook: Songbook
    let songbookCreated = false
    const now = new Date().toISOString()
    if (existing) {
      if (existing.source === 'catalog') {
        db.prepare(
          `UPDATE songbooks SET name = ?, abbreviation = ?, description = ?, language = ?, source_guid = ?, source_file = ?, updated_at = ? WHERE id = ?`,
        ).run(
          parsed.name,
          clean(parsed.abbreviation, 20) ?? null,
          clean(parsed.description, 500) ?? null,
          clean(parsed.language, 10) ?? null,
          parsed.sourceGuid ?? existing.sourceGuid ?? null,
          filename,
          now,
          existing.id,
        )
      } else {
        db.prepare('UPDATE songbooks SET source_guid = ?, source_file = ?, updated_at = ? WHERE id = ?').run(
          parsed.sourceGuid ?? existing.sourceGuid ?? null,
          filename,
          now,
          existing.id,
        )
      }
      songbook = getSongbook(existing.id)!
    } else {
      const id = `songbook-${randomUUID()}`
      db.prepare(
        `INSERT INTO songbooks (id, name, abbreviation, description, language, source, source_guid, source_file, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'catalog', ?, ?, ?, ?)`,
      ).run(
        id,
        parsed.name,
        clean(parsed.abbreviation, 20) ?? null,
        clean(parsed.description, 500) ?? null,
        clean(parsed.language, 10) ?? null,
        parsed.sourceGuid ?? null,
        filename,
        now,
        now,
      )
      songbook = getSongbook(id)!
      songbookCreated = true
    }

    const counts = importIntoSongbook(songbook, parsed.songs, now)
    db.prepare('UPDATE songbooks SET updated_at = ? WHERE id = ?').run(now, songbook.id)
    return {
      filename,
      songbookId: songbook.id,
      songbookName: songbook.name,
      songbookCreated,
      ...counts,
    }
  })()
}


