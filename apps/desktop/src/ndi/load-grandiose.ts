import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export interface GrandioseModule {
  send: (params: {
    name: string
    clockVideo?: boolean
    clockAudio?: boolean
  }) => Promise<{
    video: (frame: Record<string, unknown>) => Promise<void>
    destroy: () => Promise<void>
  }>
  FOURCC_BGRA: number
  FORMAT_TYPE_PROGRESSIVE: number
}

const require = createRequire(import.meta.url)

function grandioseCandidates(): string[] {
  const here = dirname(fileURLToPath(import.meta.url))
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

export function loadGrandiose(): GrandioseModule {
  const entry = grandioseCandidates().find((candidate) => existsSync(candidate))
  if (!entry) {
    throw new Error(
      'Module @stagetimerio/grandiose introuvable. Exécutez npm install à la racine du projet, puis npm run rebuild:ndi -w @verse-cast/desktop.',
    )
  }

  return require(entry) as GrandioseModule
}
