import type { Readable } from 'node:stream'
import type { FastifyInstance, FastifyReply } from 'fastify'
import { z } from 'zod'
import { MEDIA_SOURCES, type MediaSourceId } from '@verse-cast/shared'
import { MediaError, storeMediaStream } from '../assets.js'
import { importFromLibrary, LibraryError, listLibrarySources, searchLibrary, setLibraryKey } from '../library.js'

const sourceId = z.enum(MEDIA_SOURCES.map((source) => source.id) as [MediaSourceId, ...MediaSourceId[]])

const searchQuery = z.object({
  source: sourceId,
  q: z.string().trim().min(1).max(100),
  kind: z.enum(['image', 'video']).default('image'),
  page: z.coerce.number().int().min(1).max(20).default(1),
})

function sendProblem(reply: FastifyReply, error: unknown) {
  if (error instanceof LibraryError) return reply.status(error.statusCode).send({ error: error.message })
  if (error instanceof MediaError) return reply.status(400).send({ error: error.message })
  throw error
}

export function registerMediaRoutes(app: FastifyInstance): void {
  // Une vidéo ne tient pas en mémoire : le corps de la requête va directement sur le disque.
  app.addContentTypeParser('application/octet-stream', (_request, payload, done) => done(null, payload))

  app.post('/api/assets/file', async (request, reply) => {
    const { name } = z.object({ name: z.string().min(1).max(260) }).parse(request.query)
    try {
      return { ok: true, url: await storeMediaStream(request.body as Readable, { name, type: '' }) }
    } catch (error) {
      return sendProblem(reply, error)
    }
  })

  app.get('/api/library/sources', async () => ({ sources: listLibrarySources() }))

  app.put('/api/library/key', async (request, reply) => {
    const { source, key } = z.object({ source: sourceId, key: z.string().trim().min(8).max(200).nullable() }).parse(request.body ?? {})
    try {
      await setLibraryKey(source, key)
      return { ok: true, sources: listLibrarySources() }
    } catch (error) {
      return sendProblem(reply, error)
    }
  })

  app.get('/api/library/search', async (request, reply) => {
    const { source, q, kind, page } = searchQuery.parse(request.query)
    try {
      return { results: await searchLibrary(source, q, kind, page) }
    } catch (error) {
      return sendProblem(reply, error)
    }
  })

  app.post('/api/library/import', async (request, reply) => {
    const { id } = z.object({ id: z.string().min(1).max(120) }).parse(request.body ?? {})
    try {
      return { ok: true, url: await importFromLibrary(id) }
    } catch (error) {
      return sendProblem(reply, error)
    }
  })
}
