import { cpSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { join, dirname, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const PACK_DIR = join(ROOT, 'apps/desktop/.pack')
const SERVER_DIR = join(PACK_DIR, 'server')
const NODE_MODULES = join(PACK_DIR, 'node_modules')

const SERVER_PKG = JSON.parse(
  readFileSync(join(ROOT, 'packages/server/package.json'), 'utf8'),
)

if (!existsSync(join(ROOT, 'docs/.vitepress/dist/index.html'))) {
  console.error('Documentation non compilée : exécutez "npm run docs:build" avant de préparer le paquet bureau.')
  process.exit(1)
}

function resolveModulePath(name) {
  if (name.startsWith('@')) {
    const scoped = join(ROOT, 'node_modules', name)
    if (existsSync(scoped)) return scoped
    const scopedServer = join(ROOT, 'packages/server/node_modules', name)
    if (existsSync(scopedServer)) return scopedServer
    return null
  }

  const candidates = [
    join(ROOT, 'node_modules', name),
    join(ROOT, 'packages/server/node_modules', name),
  ]
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate
  }
  return null
}

function readPkg(name) {
  const modulePath = resolveModulePath(name)
  if (!modulePath) return null
  try {
    return JSON.parse(readFileSync(join(modulePath, 'package.json'), 'utf8'))
  } catch {
    return null
  }
}

function collectTransitiveDeps(seedNames) {
  const collected = new Set()
  const queue = [...seedNames]

  while (queue.length > 0) {
    const name = queue.shift()
    if (collected.has(name)) continue
    collected.add(name)

    const pkg = readPkg(name)
    if (!pkg) continue

    const deps = {
      ...pkg.dependencies,
      ...pkg.optionalDependencies,
    }
    for (const dep of Object.keys(deps)) {
      if (!collected.has(dep)) {
        queue.push(dep)
      }
    }
  }

  return collected
}

/** Certains modules livrent leurs sources et les binaires de tous les systèmes : seul le nôtre est utile. */
function isNeeded(name, path) {
  // Tout le nécessaire est dans dist/, le reste ne sert qu'à le compiler.
  if (name === '@stagetimerio/grandiose') return /^($|dist|package\.json$|LICENSE|README)/.test(path)
  if (name !== 'better-sqlite3') return true
  const [folder, file] = path.split(sep)
  if (folder === 'prebuilds' && file) return file.startsWith(`${process.platform}-`)
  return folder !== 'deps' && folder !== 'src'
}

function copyModule(name, targetRoot) {
  const source = resolveModulePath(name)
  if (!source) {
    console.warn(`Module manquant : ${name}`)
    return
  }
  const target = join(targetRoot, name)
  mkdirSync(dirname(target), { recursive: true })
  cpSync(source, target, { recursive: true, filter: (path) => isNeeded(name, relative(source, path)) })
}

rmSync(PACK_DIR, { recursive: true, force: true })
mkdirSync(SERVER_DIR, { recursive: true })
mkdirSync(NODE_MODULES, { recursive: true })

cpSync(join(ROOT, 'packages/server/dist'), SERVER_DIR, { recursive: true })
cpSync(join(ROOT, 'packages/server/media'), join(SERVER_DIR, 'media'), { recursive: true })
writeFileSync(join(SERVER_DIR, 'package.json'), JSON.stringify({ type: 'module' }, null, 2))

mkdirSync(join(NODE_MODULES, '@verse-cast/shared'), { recursive: true })
writeFileSync(
  join(NODE_MODULES, '@verse-cast/shared/package.json'),
  JSON.stringify({ name: '@verse-cast/shared', type: 'module', main: './dist/index.js' }, null, 2),
)
cpSync(join(ROOT, 'packages/shared/dist'), join(NODE_MODULES, '@verse-cast/shared/dist'), {
  recursive: true,
})

const seedDeps = Object.keys(SERVER_PKG.dependencies).filter((dep) => dep !== '@verse-cast/shared')
const allDeps = collectTransitiveDeps(seedDeps)

for (const dep of allDeps) {
  if (dep === '@verse-cast/shared') continue
  copyModule(dep, NODE_MODULES)
}

for (const dep of ['@stagetimerio/grandiose']) {
  copyModule(dep, NODE_MODULES)
}

console.log(`Bundle serveur desktop préparé : ${PACK_DIR} (${allDeps.size} modules + NDI)`)
