import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

/**
 * Binaire better-sqlite3 propre au Node courant, préparé par scripts/rebuild-better-sqlite3.mjs.
 * Absent dans l'application installée : le binaire Electron embarqué est alors utilisé.
 */
export function resolveSqliteBinding(): string | undefined {
  const require = createRequire(import.meta.url)
  const packageFile = require.resolve('better-sqlite3/package.json')
  const { version } = require(packageFile) as { version: string }
  const file = `better-sqlite3-${version}-abi${process.versions.modules}-${process.platform}-${process.arch}.node`
  const binding = join(dirname(packageFile), '..', '.cache', 'verse-cast', file)
  return existsSync(binding) ? binding : undefined
}
