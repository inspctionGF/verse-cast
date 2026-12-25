import type { Song, SongUsage } from '@verse-cast/shared'
import { getSong, getSongsDb } from './store.js'

/** Un chant repris plusieurs fois dans le même culte ne compte qu'une fois. */
const SAME_SERVICE_MS = 4 * 60 * 60_000

export function recordSongUse(songId: string, now = Date.now()): void {
  const song = getSong(songId)
  if (!song) return
  const db = getSongsDb()
  const recent = db.prepare('SELECT 1 FROM song_uses WHERE song_id = ? AND used_at > ?').get(songId, now - SAME_SERVICE_MS)
  if (recent) return
  db.prepare('INSERT INTO song_uses (song_id, title, author, copyright, ccli, used_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    song.id,
    song.title,
    song.author ?? null,
    song.copyright ?? null,
    song.ccli ?? null,
    now,
  )
}

/** Chants utilisés sur la période, le plus chanté d'abord. Un chant supprimé depuis y reste. */
export function listSongUsage(from: number, to = Date.now()): SongUsage[] {
  const rows = getSongsDb()
    .prepare(
      `SELECT song_id AS id, title, author, copyright, ccli, COUNT(*) AS uses, MAX(used_at) AS lastUsedAt
       FROM song_uses WHERE used_at BETWEEN ? AND ?
       GROUP BY song_id ORDER BY uses DESC, lastUsedAt DESC`,
    )
    .all(from, to) as Array<SongUsage & Record<'author' | 'copyright' | 'ccli', string | null>>
  // La fiche a pu être complétée après le culte : elle fait foi quand elle existe encore.
  return rows.map((row) => {
    const song: Partial<Song> = getSong(row.id) ?? {}
    return {
      id: row.id,
      title: song.title ?? row.title,
      author: song.author ?? row.author ?? undefined,
      copyright: song.copyright ?? row.copyright ?? undefined,
      ccli: song.ccli ?? row.ccli ?? undefined,
      uses: row.uses,
      lastUsedAt: row.lastUsedAt,
    }
  })
}

const cell = (value: string | number | undefined) => {
  const text = String(value ?? '')
  // Un tableur exécute une cellule qui commence par l'un de ces signes.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return `"${safe.replaceAll('"', '""')}"`
}

/** Tableur français : point-virgule, et marque UTF-8 pour garder les accents dans Excel. */
export function songUsageCsv(usage: SongUsage[]): string {
  const lines = usage.map((song) => [
    song.title,
    song.author,
    song.copyright,
    song.ccli,
    song.uses,
    new Date(song.lastUsedAt).toLocaleDateString('fr-FR'),
  ])
  return `\ufeff${[['Titre', 'Auteur', 'Droits', 'N° CCLI', 'Utilisations', 'Dernière fois'], ...lines]
    .map((line) => line.map(cell).join(';'))
    .join('\r\n')}\r\n`
}
