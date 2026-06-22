import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const DESKTOP_DIR = join(ROOT, 'apps/desktop')
const PACK_NODE_MODULES = join(DESKTOP_DIR, '.pack/node_modules')
const SQLITE_DIR = join(PACK_NODE_MODULES, 'better-sqlite3')
const NODE_GYP = join(ROOT, 'node_modules/node-gyp/bin/node-gyp.js')
const ELECTRON_PKG_CANDIDATES = [
  join(DESKTOP_DIR, 'node_modules/electron/package.json'),
  join(ROOT, 'node_modules/electron/package.json'),
]
const ELECTRON_PKG = ELECTRON_PKG_CANDIDATES.find((path) => existsSync(path))

function cleanEnv() {
  const env = { ...process.env }
  delete env.NODE_PATH
  delete env.npm_config_node_gyp
  return env
}

if (!existsSync(SQLITE_DIR)) {
  console.log('[pack-native] better-sqlite3 absent — rien à recompiler.')
  process.exit(0)
}

if (!existsSync(NODE_GYP) || !ELECTRON_PKG) {
  console.error('[pack-native] node-gyp ou electron introuvable. Exécutez npm install à la racine.')
  process.exit(1)
}

const electronVersion = JSON.parse(readFileSync(ELECTRON_PKG, 'utf8')).version

console.log(
  `[pack-native] Recompilation de better-sqlite3 pour Electron ${electronVersion} (serveur embarqué)…`,
)

const result = spawnSync(
  process.execPath,
  [
    NODE_GYP,
    'rebuild',
    '--release',
    `--directory=${SQLITE_DIR}`,
    `--target=${electronVersion}`,
    '--dist-url=https://electronjs.org/headers',
  ],
  {
    cwd: ROOT,
    stdio: 'inherit',
    env: {
      ...cleanEnv(),
      npm_config_node_gyp: NODE_GYP,
    },
  },
)

if (result.status !== 0) {
  console.error('[pack-native] Échec de la recompilation better-sqlite3 pour le bundle serveur.')
  process.exit(result.status ?? 1)
}

console.log('[pack-native] better-sqlite3 prêt pour le runtime Electron.')
