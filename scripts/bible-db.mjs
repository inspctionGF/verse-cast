import { existsSync, openSync, readSync, closeSync, writeSync, statSync } from 'node:fs'
import { join } from 'node:path'

const MIN_BYTES = 1024 * 1024

// En-tête SQLite : octets 18 (write version) et 19 (read version).
// Valeur 1 = journal rollback (DELETE), 2 = WAL.
const SQLITE_WAL_OFFSET = 18

/**
 * Force la base en mode rollback (DELETE) en réécrivant l'en-tête si elle est
 * en WAL. Indispensable car la base est livrée en lecture seule (Program Files) :
 * le mode WAL provoquerait « unable to open database file ». Sans dépendance
 * native (pas de better-sqlite3) pour rester fiable pendant le packaging.
 */
export function ensureRollbackJournal(dbPath) {
  if (!existsSync(dbPath)) return false
  let fd
  try {
    fd = openSync(dbPath, 'r+')
    const header = Buffer.alloc(2)
    readSync(fd, header, 0, 2, SQLITE_WAL_OFFSET)
    if (header[0] === 2 || header[1] === 2) {
      writeSync(fd, Buffer.from([1, 1]), 0, 2, SQLITE_WAL_OFFSET)
      return true
    }
    return false
  } catch {
    return false
  } finally {
    if (fd !== undefined) closeSync(fd)
  }
}

/** Base biblique déjà présente — inutile de relancer l'import (long + better-sqlite3). */
export function hasBibleDatabase(rootDir) {
  const dbPath = join(rootDir, 'data', 'bible.sqlite')
  if (!existsSync(dbPath)) return false
  try {
    return statSync(dbPath).size >= MIN_BYTES
  } catch {
    return false
  }
}

export function bibleDatabasePath(rootDir) {
  return join(rootDir, 'data', 'bible.sqlite')
}
