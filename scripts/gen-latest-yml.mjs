import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const version = process.argv[2]
if (!version) {
  console.error('Usage: node scripts/gen-latest-yml.mjs <version>')
  process.exit(1)
}

const setupName = `VerseCast-NDI-${version}-Setup.exe`
const setupPath = join(ROOT, 'apps/desktop/release', setupName)
const ymlPath = join(ROOT, 'apps/desktop/release/latest.yml')
const notesPath = join(ROOT, 'RELEASE_NOTES.md')

const buffer = readFileSync(setupPath)
const sha512 = createHash('sha512').update(buffer).digest('base64')
const size = buffer.length

const notes = readFileSync(notesPath, 'utf8')
const escapedNotes = notes
  .replace(/\\/g, '\\\\')
  .replace(/"/g, '\\"')
  .replace(/\r?\n/g, '\\r\\n')

const yml = [
  `version: ${version}`,
  'files:',
  `  - url: ${setupName}`,
  `    sha512: ${sha512}`,
  `    size: ${size}`,
  `path: ${setupName}`,
  `sha512: ${sha512}`,
  `releaseNotes: "${escapedNotes}"`,
  `releaseDate: '${new Date().toISOString()}'`,
  '',
].join('\n')

writeFileSync(ymlPath, yml)
console.log(yml)
