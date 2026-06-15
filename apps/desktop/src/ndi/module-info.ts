import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

function grandioseCandidates(): string[] {
  const candidates = [
    join(here, '../../../node_modules/@stagetimerio/grandiose/dist/index.js'),
    join(here, '../../../../node_modules/@stagetimerio/grandiose/dist/index.js'),
  ]
  if (process.resourcesPath) {
    candidates.unshift(
      join(process.resourcesPath, 'node_modules/@stagetimerio/grandiose/dist/index.js'),
    )
  }
  return candidates
}

export function resolveGrandioseEntry(): string | null {
  return grandioseCandidates().find((candidate) => existsSync(candidate)) ?? null
}

export function readGrandioseVersion(entryPath: string | null): string | null {
  if (!entryPath) return null
  const packagePath = join(dirname(entryPath), '..', 'package.json')
  if (!existsSync(packagePath)) return null
  try {
    const parsed = JSON.parse(readFileSync(packagePath, 'utf8')) as { version?: string }
    return parsed.version ?? null
  } catch {
    return null
  }
}

export interface NdiModuleInfo {
  installed: boolean
  moduleVersion: string | null
  grandiosePath: string | null
}

export function getNdiModuleInfo(): NdiModuleInfo {
  const entry = resolveGrandioseEntry()
  return {
    installed: Boolean(entry),
    moduleVersion: readGrandioseVersion(entry),
    grandiosePath: entry,
  }
}
