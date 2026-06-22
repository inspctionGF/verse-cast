import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadDotenv } from './load-dotenv.mjs'
import { hasBibleDatabase, bibleDatabasePath, ensureRollbackJournal } from './bible-db.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

loadDotenv(ROOT)

function run(command, args) {
  console.log(`\n[verse-cast] > ${command} ${args.join(' ')}`)
  const result = spawnSync(command, args, {
    cwd: ROOT,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: process.env,
  })
  if (result.status !== 0) {
    process.exit(result.status ?? 1)
  }
}

run('node', ['scripts/generate-app-icons.mjs'])
run('npm', ['run', 'build'])

if (hasBibleDatabase(ROOT)) {
  console.log('\n[verse-cast] data/bible.sqlite déjà présente — import ignoré.')
} else {
  console.log('\n[verse-cast] Compilation de better-sqlite3 pour Node.js…')
  run('npm', ['run', 'rebuild:sqlite'])
  run('npm', ['run', 'db:import'])
}

// La base est livrée en lecture seule : on garantit le mode rollback (DELETE)
// pour éviter « unable to open database file » côté client.
if (ensureRollbackJournal(bibleDatabasePath(ROOT))) {
  console.log('[verse-cast] Base convertie en mode rollback (DELETE) pour la lecture seule.')
}

if (process.argv.includes('--publish')) {
  if (!process.env.GH_TOKEN?.trim()) {
    console.error(
      '[verse-cast] GH_TOKEN manquant. Ajoutez un token GitHub (scope repo) dans le fichier .env à la racine.',
    )
    process.exit(1)
  }
  run('npm', ['run', 'dist:publish', '-w', '@verse-cast/desktop'])
  console.log('\n[verse-cast] Release publiée sur GitHub.')
} else {
  run('npm', ['run', 'dist', '-w', '@verse-cast/desktop'])
  console.log('\n[verse-cast] Installateur généré dans apps/desktop/release/')
}
