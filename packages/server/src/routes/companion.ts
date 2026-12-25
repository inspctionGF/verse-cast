import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { COMPANION_TOKEN_HEADER } from '@verse-cast/shared'
import type { ProgramManager } from '../display/program-manager.js'
import { resolveDisplayVerses } from '../display/resolve.js'
import type { SessionManager } from '../session/manager.js'
import type { StageManager } from '../stage/manager.js'
import type { WsHub } from '../ws/hub.js'
import { searchVerses } from '../db.js'
import { broadcastLiveStages, getRuntimeStageResponse } from '../stage/broadcast.js'
import {
  createCompanionSession,
  getCompanionStatus,
  revokeCompanionSession,
  setupCompanion,
  validateCompanionToken,
  verifyCompanionPin,
} from '../companion/manager.js'
import { stageIdsBody } from './schemas.js'

const loginBody = z.object({
  pin: z.string().min(4).max(8),
})

const setupBody = z.object({
  enabled: z.boolean(),
  regenerate: z.boolean().optional(),
})

const displayBody = stageIdsBody.extend({
  translation: z.string().default('LSG'),
  ref: z.string().min(1),
  dual: z.boolean().default(false),
  secondaryTranslation: z.string().optional(),
})

const searchQuery = z.object({
  q: z.string().min(1),
  translation: z.string().default('LSG'),
  limit: z.coerce.number().min(1).max(20).default(12),
})

const previewBody = z.object({
  translation: z.string().default('LSG'),
  ref: z.string().min(1),
  dual: z.boolean().default(false),
  secondaryTranslation: z.string().optional(),
})

function readCompanionToken(request: FastifyRequest): string | undefined {
  const header = request.headers[COMPANION_TOKEN_HEADER]
  if (typeof header === 'string' && header.trim()) return header.trim()
  return undefined
}

function requireCompanionAuth(request: FastifyRequest, reply: FastifyReply): boolean {
  const status = getCompanionStatus()
  if (!status.enabled) {
    reply.status(403).send({ error: 'Le compagnon téléphone n\'est pas activé.' })
    return false
  }
  const token = readCompanionToken(request)
  if (!validateCompanionToken(token)) {
    reply.status(401).send({ error: 'Session compagnon invalide ou expirée.' })
    return false
  }
  return true
}

function broadcastSession(wsHub: WsHub, sessionManager: SessionManager): void {
  wsHub.broadcast({
    type: 'session:sync',
    payload: {
      queue: sessionManager.getQueue(),
      history: sessionManager.getHistory(),
    },
  })
}

function pushDisplay(
  programManager: ProgramManager,
  stageManager: StageManager,
  sessionManager: SessionManager,
  wsHub: WsHub,
  reference: string,
  translation: string,
  dual: boolean,
  secondaryTranslation?: string,
  stageIds?: string[],
) {
  const resolved = resolveDisplayVerses(reference, translation, dual, secondaryTranslation)
  if (!resolved) return null

  stageManager.clearStageOverrides(stageIds)
  programManager.showVerses(reference, translation, dual, secondaryTranslation)
  sessionManager.recordHistory(resolved.verses, reference, translation)
  const states = broadcastLiveStages(
    programManager,
    stageManager,
    wsHub,
    'display:verse',
    stageIds,
  )
  broadcastSession(wsHub, sessionManager)
  return states
}

export async function registerCompanionRoutes(
  app: FastifyInstance,
  programManager: ProgramManager,
  stageManager: StageManager,
  sessionManager: SessionManager,
  wsHub: WsHub,
): Promise<void> {
  app.get('/api/companion/status', async () => getCompanionStatus())

  app.post('/api/companion/setup', async (request) => {
    const body = setupBody.parse(request.body ?? {})
    const result = setupCompanion(body)
    return { ok: true, ...result }
  })

  app.post('/api/companion/login', async (request, reply) => {
    const { pin } = loginBody.parse(request.body ?? {})
    if (!verifyCompanionPin(pin)) {
      return reply.status(401).send({ error: 'Code PIN incorrect.' })
    }
    const session = createCompanionSession()
    if (!session) {
      return reply.status(403).send({ error: 'Le compagnon téléphone n\'est pas activé.' })
    }
    return { ok: true, ...session }
  })

  app.post('/api/companion/logout', async (request) => {
    const token = readCompanionToken(request)
    if (token) revokeCompanionSession(token)
    return { ok: true }
  })

  app.get('/api/companion/runtime', async (request, reply) => {
    if (!requireCompanionAuth(request, reply)) return
    return getRuntimeStageResponse(programManager, stageManager)
  })

  app.get('/api/companion/queue', async (request, reply) => {
    if (!requireCompanionAuth(request, reply)) return
    return { queue: sessionManager.getQueue() }
  })

  app.get('/api/companion/search', async (request, reply) => {
    if (!requireCompanionAuth(request, reply)) return
    const { q, translation, limit } = searchQuery.parse(request.query)
    return searchVerses(translation, q, limit)
  })

  app.post('/api/companion/preview', async (request, reply) => {
    if (!requireCompanionAuth(request, reply)) return
    const body = previewBody.parse(request.body ?? {})
    const resolved = resolveDisplayVerses(
      body.ref,
      body.translation,
      body.dual,
      body.secondaryTranslation,
    )
    if (!resolved) {
      return reply.status(404).send({ error: 'Référence introuvable.' })
    }
    return {
      reference: body.ref,
      verses: resolved.verses,
      layout: resolved.layout,
    }
  })

  app.post('/api/companion/display', async (request, reply) => {
    if (!requireCompanionAuth(request, reply)) return
    const body = displayBody.parse(request.body ?? {})
    const states = pushDisplay(
      programManager,
      stageManager,
      sessionManager,
      wsHub,
      body.ref,
      body.translation,
      body.dual,
      body.secondaryTranslation,
      body.stageIds,
    )
    if (!states) {
      return reply.status(404).send({ error: 'Référence introuvable.' })
    }
    return { ok: true, states, state: states[0] }
  })

  app.post('/api/companion/queue/next', async (request, reply) => {
    if (!requireCompanionAuth(request, reply)) return
    const next = sessionManager.peekQueue()
    if (!next) {
      return reply.status(400).send({ ok: false, error: 'Le déroulé est vide.' })
    }
    const states = pushDisplay(
      programManager,
      stageManager,
      sessionManager,
      wsHub,
      next.reference,
      next.translation,
      next.dual,
      next.secondaryTranslation,
    )
    if (!states) {
      return reply
        .status(404)
        .send({ error: `Référence introuvable : ${next.reference} (${next.translation}).` })
    }
    const queue = sessionManager.removeFromQueue(next.id)
    broadcastSession(wsHub, sessionManager)
    return { ok: true, states, state: states[0], queue }
  })

  app.post('/api/companion/clear', async (request, reply) => {
    if (!requireCompanionAuth(request, reply)) return
    const { stageIds } = stageIdsBody.parse(request.body ?? {})
    if (stageIds && stageIds.length > 0) {
      stageManager.setStageBlack(stageIds)
    } else {
      stageManager.clearStageOverrides()
      programManager.setBlack()
    }
    const states = broadcastLiveStages(
      programManager,
      stageManager,
      wsHub,
      'display:black',
      stageIds,
    )
    return { ok: true, states, state: states[0] }
  })

  app.post('/api/companion/reset', async (request, reply) => {
    if (!requireCompanionAuth(request, reply)) return
    const { stageIds } = stageIdsBody.parse(request.body ?? {})
    if (stageIds && stageIds.length > 0) {
      stageManager.setStageEmpty(stageIds)
    } else {
      stageManager.clearStageOverrides()
      programManager.clear()
    }
    const states = broadcastLiveStages(
      programManager,
      stageManager,
      wsHub,
      'display:clear',
      stageIds,
    )
    return { ok: true, states, state: states[0] }
  })

  app.post('/api/companion/flip', async (request, reply) => {
    if (!requireCompanionAuth(request, reply)) return
    const { stageIds } = stageIdsBody.parse(request.body ?? {})
    if (!stageIds || stageIds.length === 0) {
      programManager.flip()
      stageManager.clearStageOverrides()
    }
    const states = broadcastLiveStages(
      programManager,
      stageManager,
      wsHub,
      'display:flip',
      stageIds,
    )
    return { ok: true, states, state: states[0], program: programManager.getProgram() }
  })
}
