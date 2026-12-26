import { createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, extname, join, resolve } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { parseVpcSongbook } from '../packages/server/dist/vpc/songbook.js'
import { parseVpcBible } from '../packages/server/dist/vpc/bible.js'

const [songbooksSource, biblesSource, outputArg = 'catalogue'] = process.argv.slice(2)
if (!songbooksSource || !biblesSource) {
  console.error('Usage : node scripts/build-catalog.mjs <dossier-recueils> <dossier-bibles> [dossier-sortie]')
  process.exit(1)
}
for (const source of [songbooksSource, biblesSource]) {
  if (!existsSync(source)) {
    console.error(`Dossier introuvable : ${source}`)
    process.exit(1)
  }
}

const output = resolve(outputArg)
const slugify = (value) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'fichier'

function uniqueSlug(base, used) {
  let slug = base
  for (let index = 2; used.has(slug); index += 1) slug = `${base}-${index}`
  used.add(slug)
  return slug
}

function listFiles(folder) {
  return readdirSync(folder)
    .filter((name) => /\.(vpc|json)$/i.test(name))
    .sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }))
}

rmSync(output, { recursive: true, force: true })
mkdirSync(join(output, 'recueils'), { recursive: true })
mkdirSync(join(output, 'bibles'), { recursive: true })

const songbooks = []
const usedSongbooks = new Set()
for (const filename of listFiles(songbooksSource)) {
  const bytes = readFileSync(join(songbooksSource, filename))
  try {
    const book = parseVpcSongbook(filename, bytes)
    const slug = uniqueSlug(slugify(book.name), usedSongbooks)
    const extension = extname(filename).toLowerCase()
    const file = `recueils/${slug}${extension}`
    writeFileSync(join(output, file), bytes)
    songbooks.push({
      id: slug,
      name: book.name,
      ...(book.abbreviation ? { abbreviation: book.abbreviation } : {}),
      ...(book.language ? { language: book.language } : {}),
      songs: book.songs.length,
      size: bytes.length,
      file,
      filename,
    })
  } catch (error) {
    console.warn(`Recueil ignoré : ${filename} (${error instanceof Error ? error.message : error})`)
  }
}

const bibles = []
const usedBibles = new Set()
for (const filename of listFiles(biblesSource)) {
  const bytes = readFileSync(join(biblesSource, filename))
  try {
    const bible = parseVpcBible(filename, bytes)
    const slug = uniqueSlug(slugify(`${bible.code} ${bible.name}`), usedBibles)
    const extension = extname(filename).toLowerCase()
    const file = `bibles/${slug}${extension}`
    writeFileSync(join(output, file), bytes)
    bibles.push({
      id: slug,
      code: bible.code,
      name: bible.name,
      language: bible.language,
      books: bible.books.length,
      verses: bible.verseCount,
      size: bytes.length,
      file,
      filename,
    })
  } catch (error) {
    console.warn(`Bible ignorée : ${filename} (${error instanceof Error ? error.message : error})`)
  }
}

songbooks.sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true }))
bibles.sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true }))
const manifest = { version: 1, updatedAt: new Date().toISOString(), songbooks, bibles }
writeFileSync(join(output, 'index.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')

console.log(`Catalogue créé : ${output}`)
console.log(`  ${songbooks.length} recueils, ${bibles.length} Bibles`)
for (const item of songbooks) console.log(`  - ${item.name} (${item.songs} chants) → ${item.file}`)
for (const item of bibles) console.log(`  - ${item.code} — ${item.name} (${item.verses} versets) → ${item.file}`)

try {
  const { ZipFile } = await import('yazl')
  const zipPath = `${output}.zip`
  const zip = new ZipFile()
  zip.addFile(join(output, 'index.json'), 'index.json')
  for (const item of [...songbooks, ...bibles]) zip.addFile(join(output, item.file), item.file)
  zip.end()
  await pipeline(zip.outputStream, createWriteStream(zipPath))
  console.log(`Archive prête : ${zipPath}`)
} catch (error) {
  console.warn(`Archive ZIP non créée : ${error instanceof Error ? error.message : error}`)
}
console.log('Copiez le contenu de ce dossier dans public/catalogue/ du site versecast.tech, puis redéployez le site.')
