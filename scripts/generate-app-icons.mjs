import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import toIco from 'to-ico'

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

cpSync(SVG_PATH, join(CONTROL_PUBLIC_DIR, 'logo.svg'))
cpSync(SVG_PATH, join(DESKTOP_BUILD_DIR, 'icon.svg'))

console.log('Icônes générées :')
console.log(`  ${join(DESKTOP_BUILD_DIR, 'icon.png')}`)
console.log(`  ${join(DESKTOP_BUILD_DIR, 'icon.ico')}`)
console.log(`  ${join(CONTROL_PUBLIC_DIR, 'favicon.png')}`)
