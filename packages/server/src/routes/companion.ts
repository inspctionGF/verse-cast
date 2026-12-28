import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { buildSongSlides, COMPANION_TOKEN_HEADER } from '@verse-cast/shared'
import type { ProgramManager } from '../display/program-manager.js'
import { broadcastSession, pushDisplay, releaseTimer } from '../display/push.js'
import { missingTargetMessage, neighbourPassage, resolveTarget } from '../display/resolve.js'
import type { SessionManager } from '../session/manager.js'
import type { StageManager } from '../stage/manager.js'
import type { WsHub } from '../ws/hub.js'
import { searchVerses } from '../db.js'
import { getAppPreferences } from '../settings/preferences.js'
import { getSongLimits } from '../settings/stages.js'
import { listSongbooks } from '../songs/songbooks.js'
import { countUnfiledSongs, getSong, listSongs } from '../songs/store.js'
import { broadcastLiveStages, getRuntimeStageResponse } from '../stage/broadcast.js'
import {
  createCompanionSession,
  getCompanionStatus,
  revokeCompanionSession,
  setupCompanion,
  validateCompanionToken,
  verifyCompanionPin,
} from '../companion/manager.js'
import { addProposal, listProposals, proposalBody } from '../songs/proposals.js'
import { slideCardSchema, songCueSchema, stageIdsBody } from './schemas.js'

const loginBody = z.object({
  pin: z.string().min(4).max(8),
})

const setupBody = z.object({
  enabled: z.boolean(),
  regenerate: z.boolean().optional(),
})

const clearBody = stageIdsBody.extend({ toggle: z.boolean().optional() })

const displayBody = stageIdsBody.extend({
  translation: z.string().default('LSG'),
  ref: z.string().min(1),
  song: songCueSchema.optional(),
  card: slideCardSchema.optional(),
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
  song: songCueSchema.optional(),
  card: slideCardSchema.optional(),
  dual: z.boolean().default(false),
  secondaryTranslation: z.string().optional(),
})

const isLocal = (ip: string) => /^(127\.|::1$|::ffff:127\.)/.test(ip)

function readCompanionToken(request: FastifyRequest): string | undefined {
  const header = request.headers[COMPANION_TOKEN_HEADER]
  if (typeof header === 'string' && header.trim()) return header.trim()
  return undefined
}

function requireCompanionAuth(request: FastifyRequest, reply: FastifyReply): boolean {
  if (!validateCompanionToken(readCompanionToken(request))) {
    if (!getCompanionStatus().enabled) {
      reply.status(403).send({ error: 'Le compagnon téléphone n\'est pas activé.' })
      return false
    }
    reply.status(401).send({ error: 'Session compagnon invalide ou expirée.' })
    return false
  }
  return true
}

export async function registerCompanionRoutes(
  app: FastifyInstance,
  programManager: ProgramManager,
  stageManager: StageManager,
  sessionManager: SessionManager,
  wsHub: WsHub,
): Promise<void> {
  const context = { programManager, stageManager, sessionManager, wsHub }

  /** Mode protégé : un téléphone parcourt le contenu en cours, le panneau OBS de cet ordinateur garde tout. */
  function refuseLocked(request: FastifyRequest, reply: FastifyReply, allowed = false): boolean {
    if (allowed || isLocal(request.ip) || !getAppPreferences().companionLock) return false
    reply.status(423).send({ error: 'Mode protégé : la régie ne laisse ce téléphone que passer au suivant ou au précédent.' })
    return true
  }

  function continues({ ref, translation, song }: z.infer<typeof displayBody>): boolean {
    const program = programManager.getProgram()
    const first = sessionManager.peekQueue()
    if (first && (song ? first.song?.id === song.id && first.song.slide === song.slide : !first.song && first.reference === ref)) return true
    if (song) return program.song?.cue.id === song.id
    return Boolean(program.reference && !program.song) && [1, -1].some((direction) => neighbourPassage(program.reference!, translation, direction as 1 | -1) === ref)
  }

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

  // Le panneau OBS tourne sur l'ordinateur de la régie, où rien n'est protégé par un code.
  app.post('/api/companion/local', async (request, reply) => {
    if (!isLocal(request.ip)) {
      return reply.status(403).send({ error: 'Ce panneau s’ouvre seulement sur l’ordinateur de la régie.' })
    }
    return { ok: true, ...createCompanionSession(true)! }
  })

  app.post('/api/companion/proposals', async (request, reply) => {
    if (!requireCompanionAuth(request, reply)) return
    const proposal = addProposal(proposalBody.parse(request.body ?? {}))
    if (!proposal) return reply.status(409).send({ error: 'Trop de chants attendent déjà la régie.' })
    wsHub.broadcast({ type: 'proposals:sync', payload: listProposals() })
    return { ok: true }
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

  app.get('/api/companion/songs', async (request, reply) => {
    if (!requireCompanionAuth(request, reply)) return
    const { q, songbook } = z.object({ q: z.string().default(''), songbook: z.string().optional() }).parse(request.query)
    return { songs: q.trim() || songbook ? listSongs(q, songbook) : [] }
  })

  app.get('/api/companion/songbooks', async (request, reply) => {
    if (!requireCompanionAuth(request, reply)) return
    return { songbooks: listSongbooks().map(({ id, name, songCount }) => ({ id, name, songCount })), unfiled: countUnfiledSongs() }
  })

  app.get('/api/companion/songs/:id', async (request, reply) => {
    if (!requireCompanionAuth(request, reply)) return
    const song = getSong((request.params as { id: string }).id)
    if (!song) return reply.status(404).send({ error: 'Chant introuvable.' })
    return { title: song.title, slides: buildSongSlides(song, getSongLimits()) }
  })

  app.post('/api/companion/preview', async (request, reply) => {
    if (!requireCompanionAuth(request, reply)) return
    const body = previewBody.parse(request.body ?? {})
    const resolved = resolveTarget({ ...body, reference: body.ref })
    if (!resolved) {
      return reply.status(404).send({ error: 'Référence introuvable.' })
    }
    return {
      reference: resolved.reference,
      verses: resolved.verses,
      layout: resolved.layout,
    }
  })

  app.post('/api/companion/display', async (request, reply) => {
    if (!requireCompanionAuth(request, reply)) return
    const body = displayBody.parse(request.body ?? {})
    if (refuseLocked(request, reply, continues(body))) return
    const states = pushDisplay(context, { ...body, reference: body.ref }, body)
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
    const states = pushDisplay(context, next, { stageIds: next.stageIds })
    if (!states) {
      return reply.status(404).send({ error: missingTargetMessage(next) })
    }
    const queue = sessionManager.removeFromQueue(next.id, true)
    broadcastSession(context)
    return { ok: true, states, state: states[0], queue }
  })

  app.post('/api/companion/clear', async (request, reply) => {
    if (!requireCompanionAuth(request, reply)) return
    if (refuseLocked(request, reply)) return
    const { stageIds, toggle } = clearBody.parse(request.body ?? {})
    if (stageIds && stageIds.length > 0) {
      stageManager.setStageBlack(stageIds)
    } else {
      stageManager.clearStageOverrides()
      if (toggle) programManager.toggleBlack()
      else programManager.setBlack()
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
    if (refuseLocked(request, reply)) return
    const { stageIds } = stageIdsBody.parse(request.body ?? {})
    releaseTimer(context, stageIds?.length ? stageIds : undefined)
    stageManager.endWelcome()
    if (stageIds && stageIds.length > 0) {
      stageManager.setStageEmpty(stageIds)
    } else {
      stageManager.clearStageOverrides()
      programManager.clear()
      stageManager.holdOthers(undefined, programManager.getProgram())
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
    if (refuseLocked(request, reply)) return
    const { stageIds } = stageIdsBody.parse(request.body ?? {})
    if (!stageIds || stageIds.length === 0) {
      if (programManager.flip().mode === 'empty') stageManager.holdOthers(undefined, programManager.getProgram())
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
