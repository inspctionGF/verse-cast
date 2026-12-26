import type { FastifyInstance, FastifyReply } from 'fastify'
import { z } from 'zod'
import {
  addSongsToSongbook,
  createSongbook,
  deleteSongbook,
  getSongbook,
  importSongbookFile,
  listSongbooks,
  removeSongFromSongbook,
  setSongSongbooks,
  SongbookInvalidError,
  updateSongbook,
} from '../songs/songbooks.js'
import { countUnfiledSongs, listSongs } from '../songs/store.js'

const songbookBody = z.object({
  name: z.string().max(200),
  abbreviation: z.string().max(20).optional(),
  description: z.string().max(500).optional(),
  language: z.string().max(10).optional(),
})

const idParams = z.object({ id: z.string().min(1) })
const songParams = z.object({ id: z.string().min(1), songId: z.string().min(1) })
const addSongsBody = z.object({ songIds: z.array(z.string().min(1)).min(1).max(2000) })
const setSongbooksBody = z.object({ songbookIds: z.array(z.string().min(1)).max(200) })
const importQuery = z.object({ filename: z.string().min(1).max(260) })
const MAX_SONGBOOK_BYTES = 50 * 1024 * 1024

function sendInvalid(reply: FastifyReply, error: unknown) {
  if (error instanceof SongbookInvalidError) return reply.status(400).send({ error: error.message })
  if (error instanceof z.ZodError) return reply.status(400).send({ error: 'Recueil invalide.' })
  throw error
}

async function readBody(body: unknown): Promise<Buffer> {
  if (Buffer.isBuffer(body)) return body
  if (typeof body === 'string') return Buffer.from(body)
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of body as AsyncIterable<Uint8Array>) {
    size += chunk.length
    if (size > MAX_SONGBOOK_BYTES) throw new SongbookInvalidError('Fichier trop volumineux.')
    chunks.push(Buffer.from(chunk))
  }
  return Buffer.concat(chunks)
}

export function registerSongbookRoutes(app: FastifyInstance): void {
  app.get('/api/songbooks', async () => ({ songbooks: listSongbooks(), unfiled: countUnfiledSongs() }))

  app.post('/api/songbooks/import', async (request, reply) => {
    try {
      const { filename } = importQuery.parse(request.query)
      const bytes = await readBody(request.body)
      return { ok: true, results: [importSongbookFile(filename, bytes)] }
    } catch (error) {
      return sendInvalid(reply, error)
    }
  })

  app.get('/api/songbooks/:id', async (request, reply) => {
    const songbook = getSongbook(idParams.parse(request.params).id)
    if (!songbook) return reply.status(404).send({ error: 'Recueil introuvable.' })
    return { songbook, songs: listSongs('', songbook.id) }
  })

  app.post('/api/songbooks', async (request, reply) => {
    try {
      return { ok: true, songbook: createSongbook(songbookBody.parse(request.body ?? {})) }
    } catch (error) {
      return sendInvalid(reply, error)
    }
  })

  app.put('/api/songbooks/:id', async (request, reply) => {
    try {
      const songbook = updateSongbook(idParams.parse(request.params).id, songbookBody.parse(request.body ?? {}))
      return songbook ? { ok: true, songbook } : reply.status(404).send({ error: 'Recueil introuvable.' })
    } catch (error) {
      return sendInvalid(reply, error)
    }
  })

  app.delete('/api/songbooks/:id', async (request, reply) =>
    deleteSongbook(idParams.parse(request.params).id) ? { ok: true } : reply.status(404).send({ error: 'Recueil introuvable.' }),
  )

  app.post('/api/songbooks/:id/songs', async (request, reply) => {
    try {
      const result = addSongsToSongbook(idParams.parse(request.params).id, addSongsBody.parse(request.body ?? {}).songIds)
      return result ? { ok: true, ...result } : reply.status(404).send({ error: 'Recueil introuvable.' })
    } catch (error) {
      return sendInvalid(reply, error)
    }
  })

  app.delete('/api/songbooks/:id/songs/:songId', async (request, reply) => {
    const { id, songId } = songParams.parse(request.params)
    if (!removeSongFromSongbook(id, songId)) return reply.status(404).send({ error: 'Chant absent de ce recueil.' })
    return { ok: true, songbook: getSongbook(id) }
  })

  app.put('/api/songs/:id/songbooks', async (request, reply) => {
    try {
      const songbookIds = setSongSongbooks(idParams.parse(request.params).id, setSongbooksBody.parse(request.body ?? {}).songbookIds)
      return songbookIds ? { ok: true, songbookIds } : reply.status(404).send({ error: 'Chant introuvable.' })
    } catch (error) {
      return sendInvalid(reply, error)
    }
  })
}
