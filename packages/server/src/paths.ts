import { dirname, join } from 'node:path'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'

const __dirname = dirname(fileURLToPath(import.meta.url))

export function getMonorepoRoot(): string {
  if (process.env.VERSE_CAST_ROOT) {
    return process.env.VERSE_CAST_ROOT
  }

  let current = join(__dirname, '..', '..', '..')

  while (current !== dirname(current)) {
    if (
      existsSync(join(current, 'VerseCast_NDI_PRD.md')) ||
      existsSync(join(current, 'data/bible.sqlite'))
    ) {
      return current
    }
    current = dirname(current)
  }

  return join(__dirname, '..', '..', '..')
}

export function getDatabasePath(): string {
  return process.env.BIBLE_DB_PATH ?? join(getMonorepoRoot(), 'data/bible.sqlite')
}

/** Traductions ajoutées depuis le catalogue ou un fichier, séparées de la base biblique livrée. */
export function getExtraBibleDatabasePath(): string {
  return process.env.BIBLE_EXTRA_DB_PATH ?? join(dirname(getSettingsPath()), 'bibles-imported.sqlite')
}

export function getSettingsPath(): string {
  if (process.env.SETTINGS_PATH) {
    return process.env.SETTINGS_PATH
  }

  if (process.env.VERSE_CAST_ROOT) {
    return join(getUserDataPath(), 'settings.json')
  }

  return join(getMonorepoRoot(), 'data/settings.json')
}

export function getAssetsPath(): string {
  return process.env.ASSETS_PATH ?? join(getMonorepoRoot(), 'data/assets')
}

/** Fonds fournis : à côté du serveur empaqueté, ou dans son paquet en développement. */
export function getBundledMediaPath(): string {
  const packed = join(__dirname, 'media')
  return existsSync(packed) ? packed : join(__dirname, '..', 'media')
}

export function getAgendasPath(): string {
  if (process.env.AGENDAS_PATH) {
    return process.env.AGENDAS_PATH
  }
  if (process.env.SETTINGS_PATH) {
    return join(dirname(process.env.SETTINGS_PATH), 'agendas')
  }
  return join(getMonorepoRoot(), 'data/agendas')
}

export function getSongsDatabasePath(): string {
  return process.env.SONGS_DB_PATH ?? join(dirname(getSettingsPath()), 'songs.sqlite')
}

export function getSessionPath(): string {
  return process.env.SESSION_PATH ?? join(dirname(getSettingsPath()), 'session.json')
}

export function getProposalsPath(): string {
  return process.env.PROPOSALS_PATH ?? join(dirname(getSettingsPath()), 'chants-proposes.json')
}

export function getTimerPath(): string {
  return process.env.TIMER_PATH ?? join(dirname(getSettingsPath()), 'timer.json')
}

export function getControlDistPath(): string {
  if (process.env.CONTROL_DIST) {
    return process.env.CONTROL_DIST
  }
  return join(getMonorepoRoot(), 'apps/control/dist')
}

export function getRendererDistPath(): string {
  if (process.env.RENDERER_DIST) {
    return process.env.RENDERER_DIST
  }
  return join(getMonorepoRoot(), 'apps/renderer/dist')
}

export function getDocsDistPath(): string {
  if (process.env.DOCS_DIST) {
    return process.env.DOCS_DIST
  }
  return join(getMonorepoRoot(), 'docs/.vitepress/dist')
}

export function getUserDataPath(): string {
  if (process.env.APPDATA) {
    return join(process.env.APPDATA, 'VerseCast')
  }
  return join(homedir(), '.versecast')
}

export function isPackagedRuntime(): boolean {
  return Boolean(process.env.VERSE_CAST_ROOT)
}
