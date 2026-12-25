import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto'
import { readSettingsFile, writeSettingsFile } from '../settings/file.js'

const SESSION_TTL_MS = 24 * 60 * 60 * 1000

interface CompanionSession {
  token: string
  createdAt: number
  expiresAt: number
  /** Ouverte sur l'ordinateur de la régie : ni PIN, ni compagnon activé. */
  local: boolean
}

const sessions = new Map<string, CompanionSession>()

function hashPin(pin: string, salt: string): string {
  return createHash('sha256').update(`${salt}:${pin}`).digest('hex')
}

function generatePin(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0')
}

function purgeExpiredSessions(): void {
  const now = Date.now()
  for (const [token, session] of sessions) {
    if (session.expiresAt <= now) {
      sessions.delete(token)
    }
  }
}

export function getCompanionEnabled(): boolean {
  const settings = readSettingsFile()
  return settings.companionEnabled === true && Boolean(settings.companionPinHash)
}

export function getCompanionStatus(): { enabled: boolean; activeSessions: number } {
  purgeExpiredSessions()
  return {
    enabled: getCompanionEnabled(),
    activeSessions: sessions.size,
  }
}

export function setupCompanion(options: {
  enabled: boolean
  regenerate?: boolean
}): { enabled: boolean; pin?: string } {
  const settings = readSettingsFile()
  const currentlyEnabled = settings.companionEnabled === true && Boolean(settings.companionPinHash)

  if (!options.enabled) {
    settings.companionEnabled = false
    writeSettingsFile(settings)
    for (const [token, session] of sessions) if (!session.local) sessions.delete(token)
    return { enabled: false }
  }

  let pin: string | undefined
  if (!currentlyEnabled || options.regenerate || !settings.companionPinHash) {
    pin = generatePin()
    const salt = randomBytes(16).toString('hex')
    settings.companionPinSalt = salt
    settings.companionPinHash = hashPin(pin, salt)
  }

  settings.companionEnabled = true
  writeSettingsFile(settings)
  return { enabled: true, pin }
}

export function verifyCompanionPin(pin: string): boolean {
  if (!getCompanionEnabled()) return false
  const settings = readSettingsFile()
  if (!settings.companionPinHash || !settings.companionPinSalt) return false
  return settings.companionPinHash === hashPin(pin.trim(), settings.companionPinSalt)
}

export function createCompanionSession(local = false): { token: string; expiresAt: string } | null {
  if (!local && !getCompanionEnabled()) return null
  purgeExpiredSessions()
  const token = randomUUID()
  const createdAt = Date.now()
  const expiresAt = createdAt + SESSION_TTL_MS
  sessions.set(token, { token, createdAt, expiresAt, local })
  return { token, expiresAt: new Date(expiresAt).toISOString() }
}

export function validateCompanionToken(token: string | undefined): boolean {
  if (!token) return false
  purgeExpiredSessions()
  const session = sessions.get(token)
  if (!session || (!session.local && !getCompanionEnabled())) return false
  if (session.expiresAt <= Date.now()) {
    sessions.delete(token)
    return false
  }
  return true
}

export function revokeCompanionSession(token: string): void {
  sessions.delete(token)
}

export function clearCompanionSessions(): void {
  sessions.clear()
}
