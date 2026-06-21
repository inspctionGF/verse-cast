import { app } from 'electron'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))

export function resolveAppIconPath(): string | undefined {
  const candidates = [
    join(__dirname, '../build/icon.png'),
    join(process.resourcesPath, 'icons/icon.png'),
  ]

  if (!app.isPackaged) {
    candidates.reverse()
  }

  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate
  }

  return undefined
}
