import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { z } from 'zod'
import type { SessionState } from '@verse-cast/shared'
import { getSessionPath } from '../paths.js'
import { slideCardSchema } from '../routes/schemas.js'

const cue = z.object({ id: z.string(), slide: z.number().int().min(0) }).optional()
const common = {
  id: z.string(),
  reference: z.string(),
  translation: z.string(),
  secondaryTranslation: z.string().optional(),
  card: slideCardSchema.optional(),
  song: cue,
}

const queued = z.object({
  ...common,
  dual: z.boolean(),
  stageIds: z.array(z.string()).optional(),
  note: z.string().optional(),
  section: z.string().optional(),
  sourceId: z.string().optional(),
  addedAt: z.number(),
})

const storedSession = z.object({
  savedAt: z.number(),
  queue: z.array(queued),
  played: z.array(queued).default([]),
  service: z.object({ id: z.string(), name: z.string(), itemIds: z.array(z.string()) }).nullable().default(null),
  history: z.array(z.object({ ...common, dual: z.boolean().optional(), text: z.string(), displayedAt: z.number() })),
})

/** Au-delà, le déroulé est celui d'un autre culte : seul l'historique est repris. */
const QUEUE_LIFETIME_MS = 12 * 60 * 60_000

const NO_RUNDOWN = { queue: [], played: [], service: null }

export function readSession(): SessionState {
  try {
    const { savedAt, history, ...rundown } = storedSession.parse(JSON.parse(readFileSync(getSessionPath(), 'utf8')))
    return { ...(Date.now() - savedAt < QUEUE_LIFETIME_MS ? rundown : NO_RUNDOWN), history }
  } catch {
    return { ...NO_RUNDOWN, history: [] }
  }
}

export function writeSession(session: SessionState): void {
  const path = getSessionPath()
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(`${path}.tmp`, JSON.stringify({ savedAt: Date.now(), ...session }), 'utf8')
  renameSync(`${path}.tmp`, path)
}
