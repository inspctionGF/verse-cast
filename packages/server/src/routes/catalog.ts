import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { getCatalog, importCatalogItems } from '../catalog.js'
import { streamProgress, wantsProgress } from './progress.js'

const importBody = z.object({
  songbooks: z.array(z.string().min(1).max(120)).max(200).optional(),
  bibles: z.array(z.string().min(1).max(120)).max(200).optional(),
})

export function registerCatalogRoutes(app: FastifyInstance): void {
  app.get('/api/catalog', async () => getCatalog())

  app.post('/api/catalog/import', async (request, reply) => {
    const body = importBody.parse(request.body ?? {})
    if (wantsProgress(request)) {
      await streamProgress(reply, async (report) => ({ ok: true, ...(await importCatalogItems(body, report)) }))
      return
    }
    try {
      return { ok: true, ...(await importCatalogItems(body)) }
    } catch (error) {
      return reply.status(502).send({ error: error instanceof Error ? error.message : 'Catalogue en ligne injoignable.' })
    }
  })
}
