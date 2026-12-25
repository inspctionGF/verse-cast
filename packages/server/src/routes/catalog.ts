import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { getCatalog, importCatalogItems } from '../catalog.js'

const importBody = z.object({
  songbooks: z.array(z.string().min(1).max(120)).max(200).optional(),
  bibles: z.array(z.string().min(1).max(120)).max(200).optional(),
})

export function registerCatalogRoutes(app: FastifyInstance): void {
  app.get('/api/catalog', async () => getCatalog())

  app.post('/api/catalog/import', async (request, reply) => {
    try {
      const body = importBody.parse(request.body ?? {})
      return { ok: true, ...(await importCatalogItems(body)) }
    } catch (error) {
      return reply.status(502).send({ error: error instanceof Error ? error.message : 'Catalogue en ligne injoignable.' })
    }
  })
}
