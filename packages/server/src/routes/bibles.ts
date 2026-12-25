import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { closeExtraBibleDb } from '../bibles/extra.js'
import { importBibleUpload, removeImportedBible } from '../bibles/importer.js'

const importQuery = z.object({ filename: z.string().min(1).max(260) })
const codeParams = z.object({ code: z.string().min(1).max(20) })
const MAX_BIBLE_BYTES = 100 * 1024 * 1024

async function readBody(body: unknown): Promise<Buffer> {
  if (Buffer.isBuffer(body)) return body
  if (typeof body === 'string') return Buffer.from(body)
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of body as AsyncIterable<Uint8Array>) {
    size += chunk.length
    if (size > MAX_BIBLE_BYTES) throw new Error('Fichier trop volumineux.')
    chunks.push(Buffer.from(chunk))
  }
  return Buffer.concat(chunks)
}

export function registerBibleRoutes(app: FastifyInstance): void {
  app.addHook('onClose', async () => closeExtraBibleDb())

  app.post('/api/bibles/import', async (request, reply) => {
    const { filename } = importQuery.parse(request.query)
    let bytes: Buffer
    try {
      bytes = await readBody(request.body)
    } catch (error) {
      return reply.status(400).send({ error: error instanceof Error ? error.message : 'Fichier illisible.' })
    }
    return { ok: true, results: [importBibleUpload(filename, bytes)] }
  })

  app.delete('/api/bibles/imported/:code', async (request, reply) => {
    const { code } = codeParams.parse(request.params)
    return removeImportedBible(code) ? { ok: true } : reply.status(404).send({ error: 'Traduction importée introuvable.' })
  })
}
