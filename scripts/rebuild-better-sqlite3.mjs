// Garantit un binaire better-sqlite3 compatible avec le Node courant.
//
// electron-builder remplace node_modules/better-sqlite3/build par la version Electron à chaque
// création d'installateur. Le binaire du serveur est donc conservé à part, un fichier par ABI de
// Node, et chargé par native-binding.ts. Rien ici ne modifie le module partagé.
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const modulesDir = path.join(root, 'node_modules')
const moduleDir = path.join(modulesDir, 'better-sqlite3')
const packageFile = path.join(moduleDir, 'package.json')
const force = process.argv.includes('--force')

if (!existsSync(packageFile)) {
  console.log('[sqlite] better-sqlite3 absent, rien à préparer.')
  process.exit(0)
}

const requireFromRoot = createRequire(path.join(root, 'noop.cjs'))
const { version } = requireFromRoot(packageFile)
const target = path.join(
  modulesDir,
  '.cache',
  'verse-cast',
  `better-sqlite3-${version}-abi${process.versions.modules}-${process.platform}-${process.arch}.node`,
)
const label = `Node ${process.version} (ABI ${process.versions.modules})`

/** Ouvre réellement une base dans un processus séparé : un simple require ne charge pas le binaire. */
function loads(binary) {
  if (!existsSync(binary)) return false
  const script =
    'const D=require(process.argv[1]);new D(":memory:",{nativeBinding:process.argv[2]}).close()'
  return spawnSync(process.execPath, ['-e', script, moduleDir, binary], { stdio: 'ignore' }).status === 0
}

function install(binary) {
  mkdirSync(path.dirname(target), { recursive: true })
  const partial = `${target}.${process.pid}.tmp`
  copyFileSync(binary, partial)
  renameSync(partial, target)
}

function runIn(cwd, script, args) {
  if (!existsSync(script)) return false
  const env = { ...process.env }
  delete env.NODE_PATH
  delete env.npm_config_node_gyp
  return spawnSync(process.execPath, [script, ...args], { cwd, stdio: 'inherit', env }).status === 0
}

if (!force && loads(target)) {
  console.log(`[sqlite] Binaire prêt pour ${label}.`)
  process.exit(0)
}

const shared = path.join(moduleDir, 'build', 'Release', 'better_sqlite3.node')
if (!force && loads(shared)) {
  install(shared)
  console.log(`[sqlite] Binaire enregistré pour ${label}.`)
  process.exit(0)
}

console.log(`[sqlite] Préparation du binaire pour ${label}…`)
const workRoot = mkdtempSync(path.join(tmpdir(), 'versecast-sqlite-'))
const workDir = path.join(workRoot, 'better-sqlite3')
const built = path.join(workDir, 'build', 'Release', 'better_sqlite3.node')
let ready = false

try {
  cpSync(moduleDir, workDir, {
    recursive: true,
    filter: (source) => path.relative(moduleDir, source).split(path.sep)[0] !== 'build',
  })
  const steps = [
    ['Téléchargement du binaire officiel', path.join(modulesDir, 'prebuild-install', 'bin.js'), []],
    ['Compilation locale', path.join(modulesDir, 'node-gyp', 'bin', 'node-gyp.js'), ['rebuild', '--release']],
  ]
  for (const [step, script, args] of steps) {
    console.log(`[sqlite] ${step}…`)
    if (runIn(workDir, script, args) && loads(built)) {
      install(built)
      ready = loads(target)
      if (ready) break
    }
  }
} finally {
  rmSync(workRoot, { recursive: true, force: true })
}

if (!ready) {
  console.error('')
  console.error(`[sqlite] Impossible de préparer better-sqlite3 pour ${label}.`)
  console.error('Vérifiez la connexion internet, ou installez les outils de compilation C++, puis relancez :')
  console.error('  npm run rebuild:sqlite')
  process.exit(1)
}

console.log(`[sqlite] Binaire prêt pour ${label}.`)
