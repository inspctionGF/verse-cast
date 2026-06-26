import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const moduleDir = path.join(root, 'node_modules', 'better-sqlite3')
const binaryPath = path.join(moduleDir, 'build', 'Release', 'better_sqlite3.node')
const nodeGypPath = path.join(root, 'node_modules', 'node-gyp', 'bin', 'node-gyp.js')

// `--force` ignore le test de chargement et recompile systématiquement.
const force = process.argv.includes('--force')

// Le serveur de dev (tsx) tourne sous le Node système courant. Si le binaire se
// charge déjà sous ce Node (bon ABI), inutile de recompiler : on évite ainsi un
// rebuild coûteux à chaque démarrage tout en garantissant un binaire compatible.
function binaryLoadsUnderCurrentNode() {
  if (!existsSync(binaryPath)) return false
  try {
    const requireFromRoot = createRequire(path.join(root, 'noop.cjs'))
    requireFromRoot('better-sqlite3')
    return true
  } catch {
    return false
  }
}
const packFallback = path.join(
  root,
  'apps',
  'desktop',
  '.pack',
  'node_modules',
  'better-sqlite3',
  'build',
  'Release',
  'better_sqlite3.node',
)

function cleanEnv() {
  const env = { ...process.env }
  delete env.NODE_PATH
  delete env.npm_config_node_gyp
  return env
}

function tryFreeDevPorts() {
  spawnSync(process.execPath, [path.join(root, 'scripts', 'free-dev-ports.mjs')], {
    cwd: root,
    stdio: 'ignore',
    env: cleanEnv(),
  })
}

function rebuildWithStandardNodeGyp() {
  if (!existsSync(nodeGypPath)) {
    console.warn('[postinstall] node-gyp standard introuvable — fallback npm rebuild.')
    return spawnSync('npm', ['rebuild', 'better-sqlite3'], {
      cwd: root,
      stdio: 'inherit',
      shell: true,
      env: cleanEnv(),
    })
  }

  // @electron/node-gyp (v10) ne reconnaît pas VS 2026 ; node-gyp npm (v12+) oui.
  return spawnSync(
    process.execPath,
    [nodeGypPath, 'rebuild', '--release', `--directory=${moduleDir}`],
    {
      cwd: root,
      stdio: 'inherit',
      env: {
        ...cleanEnv(),
        npm_config_node_gyp: nodeGypPath,
      },
    },
  )
}

function copyFromPackFallback() {
  if (!existsSync(packFallback)) return false

  mkdirSync(path.dirname(binaryPath), { recursive: true })
  copyFileSync(packFallback, binaryPath)
  console.log('[postinstall] Binaire better-sqlite3 copié depuis apps/desktop/.pack')
  return true
}

if (!existsSync(path.join(moduleDir, 'package.json'))) {
  console.log('[postinstall] better-sqlite3 absent — rien à compiler.')
  process.exit(0)
}

if (!force && binaryLoadsUnderCurrentNode()) {
  console.log(
    `[postinstall] better-sqlite3 déjà compatible avec Node ${process.version} (ABI ${process.versions.modules}) — recompilation ignorée.`,
  )
  process.exit(0)
}

console.log('[postinstall] Compilation de better-sqlite3…')
tryFreeDevPorts()

const result = rebuildWithStandardNodeGyp()

if (existsSync(binaryPath)) {
  if (result.status !== 0) {
    console.warn('[postinstall] Rebuild partiel — binaire existant conservé.')
  } else {
    console.log('[postinstall] better-sqlite3 prêt.')
  }
  process.exit(0)
}

console.warn('[postinstall] Rebuild échoué — tentative de copie depuis le cache .pack…')
if (copyFromPackFallback()) {
  process.exit(0)
}

console.error('')
console.error('[postinstall] Échec : better_sqlite3.node introuvable.')
console.error('Fermez VerseCast / Electron, puis relancez :')
console.error('  node scripts/rebuild-better-sqlite3.mjs')
console.error('')
process.exit(1)
