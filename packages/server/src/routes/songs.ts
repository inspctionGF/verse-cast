import type { FastifyInstance, FastifyReply } from 'fastify'
import { z } from 'zod'
import { DEFAULT_LINES_PER_SLIDE, MAX_LINES_PER_SLIDE } from '@verse-cast/shared'
import {
  closeSongsDb,
  createSong,
  deleteSong,
  getSong,
  importSongs,
  listSongs,
  SongInvalidError,
  updateSong,
} from '../songs/store.js'
import { listSongUsage, songUsageCsv } from '../songs/usage.js'

export const songBody = z.object({
  title: z.string().max(200),
  author: z.string().max(300).optional(),
  copyright: z.string().max(500).optional(),
  ccli: z.string().max(40).optional(),
  lyrics: z.string().max(100_000),
  arrangement: z.array(z.string().min(1)).max(100).default([]),
  linesPerSlide: z.number().int().min(0).max(MAX_LINES_PER_SLIDE).default(DEFAULT_LINES_PER_SLIDE),
  timings: z.array(z.object({ at: z.number().min(0), text: z.string().max(500) })).max(2000).optional(),
})

const importBody = z.object({
  files: z
    .array(z.object({ filename: z.string().min(1).max(260), content: z.string().max(100_000) }))
    .min(1)
    .max(500),
})

const songParams = z.object({ id: z.string() })
const DAY_MS = 24 * 60 * 60_000
const usageQuery = z.object({ days: z.coerce.number().int().min(1).max(3660).default(90) })
const listQuery = z.object({ q: z.string().optional(), songbook: z.string().optional() })

const notFound = (reply: FastifyReply) => reply.status(404).send({ error: 'Chant introuvable.' })

function sendInvalid(reply: FastifyReply, error: unknown) {
  if (error instanceof SongInvalidError) return reply.status(400).send({ error: error.message })
  if (error instanceof z.ZodError) return reply.status(400).send({ error: 'Chant invalide ou trop long.' })
  throw error
}

export function registerSongRoutes(app: FastifyInstance): void {
  app.addHook('onClose', async () => closeSongsDb())

  app.get('/api/songs', async (request) => {
    const { q, songbook } = listQuery.parse(request.query)
    return { songs: listSongs(q, songbook) }
  })

  app.get('/api/songs/usage', async (request) => {
    const { days } = usageQuery.parse(request.query)
    return { songs: listSongUsage(Date.now() - days * DAY_MS) }
  })

  app.get('/api/songs/usage.csv', async (request, reply) => {
    const { days } = usageQuery.parse(request.query)
    return reply
      .type('text/csv; charset=utf-8')
      .header('content-disposition', 'attachment; filename="chants-utilises.csv"')
      .send(songUsageCsv(listSongUsage(Date.now() - days * DAY_MS)))
  })

  app.get('/api/songs/:id', async (request, reply) => {
    const song = getSong(songParams.parse(request.params).id)
    return song ? { song } : notFound(reply)
  })

  app.post('/api/songs', async (request, reply) => {
    try {
      return { ok: true, song: createSong(songBody.parse(request.body ?? {})) }
    } catch (error) {
      return sendInvalid(reply, error)
    }
  })

  app.put('/api/songs/:id', async (request, reply) => {
    try {
      const song = updateSong(songParams.parse(request.params).id, songBody.parse(request.body ?? {}))
      return song ? { ok: true, song } : notFound(reply)
    } catch (error) {
      return sendInvalid(reply, error)
    }
  })

  app.delete('/api/songs/:id', async (request, reply) =>
    deleteSong(songParams.parse(request.params).id) ? { ok: true } : notFound(reply),
  )

  app.post('/api/songs/import', async (request, reply) => {
    try {
      return { ok: true, ...importSongs(importBody.parse(request.body ?? {}).files) }
    } catch (error) {
      return sendInvalid(reply, error)
    }
  })
}
