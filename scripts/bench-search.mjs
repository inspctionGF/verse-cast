import Database from 'better-sqlite3'
import { existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveSqliteBinding } from '../packages/server/src/native-binding.ts'

const __dirname = dirname(fileURLToPath(import.meta.url))
const DB_PATH = join(__dirname, '..', 'data', 'bible.sqlite')

const QUERIES = [
  'amour',
  'Bondye',
  'lavi',
  'Jan 3:16',
  'foi',
  'grace',
  'syèl',
  'pè',
  'lajounen',
  'misericord',
]

if (!existsSync(DB_PATH)) {
  console.error('Base introuvable. Exécutez npm run db:import')
  process.exit(1)
}

const db = new Database(DB_PATH, { readonly: true, nativeBinding: resolveSqliteBinding() })

function benchSearch(query, translation = 'LSG') {
  const ftsQuery = query
    .trim()
    .split(/\s+/)
    .map((term) => `${term.replace(/[^\p{L}\p{N}]/gu, '')}*`)
    .join(' AND ')

  const start = performance.now()
  db.prepare(
    `
    SELECT COUNT(*) AS c FROM verses_fts
    JOIN verses v ON v.id = verses_fts.rowid
    JOIN books b ON b.id = v.book_id
    JOIN translations t ON t.id = b.translation_id
    WHERE verses_fts MATCH ? AND t.code = ?
  `,
  ).get(ftsQuery, translation)
  return performance.now() - start
}

const times = []
for (let i = 0; i < 50; i++) {
  const q = QUERIES[i % QUERIES.length]
  times.push(benchSearch(q))
}

times.sort((a, b) => a - b)
const p95 = times[Math.floor(times.length * 0.95)]
const avg = times.reduce((a, b) => a + b, 0) / times.length

console.log('Benchmark FTS (50 requêtes, LSG)')
console.log(`  Moyenne : ${avg.toFixed(2)} ms`)
console.log(`  P95     : ${p95.toFixed(2)} ms`)
console.log(`  Cible PRD : < 100 ms p95 — ${p95 < 100 ? 'OK' : 'ÉCHEC'}`)

db.close()
