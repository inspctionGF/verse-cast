import { copyFileSync, existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { readRtf, tidyLyrics, type SongInput } from '@verse-cast/shared'
import { importSongInputs, SongInvalidError, type SongImportReport } from './store.js'

interface EasyWorshipRow {
  id: number
  title: string | null
  author: string | null
  copyright: string | null
  reference: string | null
}

const SONGS = 'songs.db'
const WORDS = 'songwords.db'
const MAX_DEPTH = 6

function defaultRoots(): string[] {
  const shared = process.env.PUBLIC ?? 'C:\\Users\\Public'
  return [join(shared, 'Documents', 'Softouch'), join(homedir(), 'Documents', 'Softouch'), join(homedir(), 'Documents', 'EasyWorship')]
}

/** Dossier des bases EasyWorship 6 et 7 sur cet ordinateur. */
export function findEasyWorship(roots = defaultRoots()): string | null {
  const visit = (directory: string, depth: number): string | null => {
    let entries
    try {
      entries = readdirSync(directory, { withFileTypes: true })
    } catch {
      return null
    }
    const names = entries.map((entry) => entry.name.toLowerCase())
    if (names.includes(SONGS) && names.includes(WORDS)) return directory
    if (depth === 0) return null
    for (const entry of entries) {
      const found = entry.isDirectory() ? visit(join(directory, entry.name), depth - 1) : null
      if (found) return found
    }
    return null
  }
  for (const root of roots) {
    const found = existsSync(root) ? visit(root, MAX_DEPTH) : null
    if (found) return found
  }
  return null
}

/** Lit toujours une copie : les bases d'EasyWorship ne sont jamais ouvertes ni modifiées. */
function importCopy(fill: (directory: string) => void): SongImportReport {
  const directory = mkdtempSync(join(tmpdir(), 'versecast-ew-'))
  try {
    fill(directory)
    return importSongInputs(readSongs(directory))
  } finally {
    rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  }
}

function readSongs(directory: string): Array<{ filename: string; read: () => SongInput }> {
  const songs = new Database(join(directory, SONGS))
  const words = new Database(join(directory, WORDS))
  try {
    const columns = (songs.pragma('table_info(song)') as Array<{ name: string }>).map((column) => column.name)
    const pick = (name: string, alias = name) => `${columns.includes(name) ? name : 'NULL'} AS ${alias}`
    const rows = songs
      .prepare(`SELECT rowid AS id, title, ${pick('author')}, ${pick('copyright')}, ${pick('reference_number', 'reference')} FROM song`)
      .all() as EasyWorshipRow[]
    const lyrics = new Map(
      (words.prepare('SELECT song_id AS id, words FROM word').all() as Array<{ id: number; words: string | null }>).map((row) => [row.id, row.words ?? '']),
    )
    return rows.map((row) => ({
      filename: row.title || `Chant ${row.id}`,
      read: () => {
        const tidy = tidyLyrics(readRtf((lyrics.get(row.id) ?? '').replace(/\\sdslidemarker\b/g, '\\par\\par ')))
        const number = row.reference?.trim() ?? ''
        return {
          title: row.title?.trim() || 'Sans titre',
          author: row.author?.trim() || tidy.details.author,
          copyright: row.copyright?.trim() || tidy.details.copyright,
          ccli: /^\d{3,}$/.test(number) ? number : tidy.details.ccli,
          lyrics: tidy.lyrics,
          arrangement: [],
          linesPerSlide: 0,
        }
      },
    }))
  } catch {
    throw new SongInvalidError('Bases illisibles. Choisissez Songs.db et SongWords.db d’EasyWorship 6 ou 7, avec EasyWorship fermé.')
  } finally {
    songs.close()
    words.close()
  }
}

export const importEasyWorshipFiles = (songs: Uint8Array, words: Uint8Array): SongImportReport =>
  importCopy((directory) => {
    writeFileSync(join(directory, SONGS), songs)
    writeFileSync(join(directory, WORDS), words)
  })

export const importEasyWorshipFolder = (source: string): SongImportReport =>
  importCopy((directory) => {
    for (const name of readdirSync(source)) {
      // Les fichiers « -wal » contiennent les derniers changements d'un EasyWorship encore ouvert.
      if (/^song(s|words)\.db(-wal)?$/i.test(name)) copyFileSync(join(source, name), join(directory, name.toLowerCase()))
    }
  })
