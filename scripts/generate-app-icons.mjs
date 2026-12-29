import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { toIco } from './ico.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const SVG_PATH = join(ROOT, 'public/logo.svg')
const DESKTOP_BUILD_DIR = join(ROOT, 'apps/desktop/build')
const CONTROL_PUBLIC_DIR = join(ROOT, 'apps/control/public')
const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256]

mkdirSync(DESKTOP_BUILD_DIR, { recursive: true })
mkdirSync(CONTROL_PUBLIC_DIR, { recursive: true })

const svg = readFileSync(SVG_PATH)

await sharp(svg, { density: 320 })
  .resize(1024, 1024, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png()
  .toFile(join(DESKTOP_BUILD_DIR, 'icon.png'))

const pngBuffers = await Promise.all(
  ICO_SIZES.map((size) =>
    sharp(svg, { density: 320 })
      .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer(),
  ),
)

writeFileSync(join(DESKTOP_BUILD_DIR, 'icon.ico'), await toIco(pngBuffers))

await sharp(svg, { density: 320 })
  .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png()
  .toFile(join(DESKTOP_BUILD_DIR, 'icon@2x.png'))

await sharp(svg, { density: 320 })
  .resize(32, 32, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png()
  .toFile(join(CONTROL_PUBLIC_DIR, 'favicon.png'))

// Icône des fichiers .vsct : une page au coin plié qui porte la marque. electron-builder la trouve par son nom.
const glyphs = [...svg.toString('utf8').matchAll(/<path class="st1" d="([^"]+)"/g)]
  .map(([, d]) => `<path fill="#f4c464" d="${d}"/>`)
  .join('')
const pageIcon = (size) => {
  const small = size < 48
  const page = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
    <g stroke="#7f97bd" stroke-width="${small ? 22 : 10}" stroke-linejoin="round">
      <path fill="#fff" d="M92 20h228l100 100v372H92z"/>
      <path fill="#cfdbec" d="M320 20v100h100z"/>
    </g>
    <rect x="44" y="204" width="424" height="216" rx="24" fill="#0b0baa"/>
    <g transform="translate(47 154) scale(0.6)">${glyphs}</g>
  </svg>`
  return sharp(Buffer.from(page), { density: 200 }).resize(size, size).png().toBuffer()
}

writeFileSync(join(DESKTOP_BUILD_DIR, 'vsct.ico'), await toIco(await Promise.all(ICO_SIZES.map(pageIcon))))

const icnsBlock = (type, content) => {
  const header = Buffer.alloc(8)
  header.write(type, 0, 'latin1')
  header.writeUInt32BE(content.length + 8, 4)
  return Buffer.concat([header, content])
}
const icnsPages = [['ic07', 128], ['ic08', 256], ['ic09', 512]]
const icnsEntries = await Promise.all(icnsPages.map(async ([type, size]) => icnsBlock(type, await pageIcon(size))))
writeFileSync(join(DESKTOP_BUILD_DIR, 'vsct.icns'), icnsBlock('icns', Buffer.concat(icnsEntries)))

cpSync(SVG_PATH, join(CONTROL_PUBLIC_DIR, 'logo.svg'))
cpSync(SVG_PATH, join(DESKTOP_BUILD_DIR, 'icon.svg'))

console.log('Icônes générées :')
console.log(`  ${join(DESKTOP_BUILD_DIR, 'icon.png')}`)
console.log(`  ${join(DESKTOP_BUILD_DIR, 'icon.ico')}`)
console.log(`  ${join(DESKTOP_BUILD_DIR, 'vsct.ico')}`)
console.log(`  ${join(CONTROL_PUBLIC_DIR, 'favicon.png')}`)
