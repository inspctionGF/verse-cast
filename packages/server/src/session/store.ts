import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { z } from 'zod'
import type { SessionState } from '@verse-cast/shared'
import { getSessionPath } from '../paths.js'

const cue = z.object({ id: z.string(), slide: z.number().int().min(0) }).optional()
const common = {
  id: z.string(),
  reference: z.string(),
  translation: z.string(),
  secondaryTranslation: z.string().optional(),
  song: cue,
}

const storedSession = z.object({
  savedAt: z.number(),
  queue: z.array(z.object({ ...common, dual: z.boolean(), stageIds: z.array(z.string()).optional(), addedAt: z.number() })),
  history: z.array(z.object({ ...common, dual: z.boolean().optional(), text: z.string(), displayedAt: z.number() })),
})

/** Au-delà, le déroulé est celui d'un autre culte : seul l'historique est repris. */
const QUEUE_LIFETIME_MS = 12 * 60 * 60_000

export function readSession(): SessionState {
  try {
    const { savedAt, queue, history } = storedSession.parse(JSON.parse(readFileSync(getSessionPath(), 'utf8')))
    return { queue: Date.now() - savedAt < QUEUE_LIFETIME_MS ? queue : [], history }
  } catch {
    return { queue: [], history: [] }
  }
}

export function writeSession(session: SessionState): void {
  const path = getSessionPath()
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(`${path}.tmp`, JSON.stringify({ savedAt: Date.now(), ...session }), 'utf8')
  renameSync(`${path}.tmp`, path)
}
