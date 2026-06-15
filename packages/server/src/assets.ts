import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { join, extname } from 'node:path'
import { randomBytes } from 'node:crypto'
import { getAssetsPath } from './paths.js'

const ALLOWED_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'])

export function saveAsset(filename: string, base64Data: string): { url: string; filename: string } {
  const ext = extname(filename).toLowerCase()
  if (!ALLOWED_EXT.has(ext)) {
    throw new Error('Format d\'image non supporté.')
  }

  const safeName = `${Date.now()}-${randomBytes(4).toString('hex')}${ext}`
  const assetsDir = getAssetsPath()
  mkdirSync(assetsDir, { recursive: true })

  const buffer = Buffer.from(base64Data, 'base64')
  if (buffer.length > 5 * 1024 * 1024) {
    throw new Error('Image trop volumineuse (max 5 Mo).')
  }

  writeFileSync(join(assetsDir, safeName), buffer)
  return { url: `/uploads/${safeName}`, filename: safeName }
}

export function assetsDirectoryReady(): boolean {
  const dir = getAssetsPath()
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
  return true
}
