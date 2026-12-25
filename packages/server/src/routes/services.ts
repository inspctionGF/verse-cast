import type { FastifyInstance, FastifyReply } from 'fastify'
import type { Readable } from 'node:stream'
import { z } from 'zod'
import { SERVICE_FILE_EXTENSION } from '@verse-cast/shared'
import { MediaError } from '../assets.js'
import {
  collectService,
  discardAllServiceFiles,
  discardServiceFile,
  openServiceFile,
  receiveServiceFile,
  ServiceFileError,
  writeServiceFile,
} from '../services/service-file.js'
import { getAgenda } from '../settings/agendas.js'

const idParams = z.object({ id: z.string() })
const tokenParams = z.object({ token: z.string() })
const openBody = z.object({ mode: z.enum(['copy', 'replace']) })

function sendProblem(reply: FastifyReply, error: unknown) {
  if (error instanceof ServiceFileError || error instanceof MediaError) return reply.status(400).send({ error: error.message })
  throw error
}

export function registerServiceRoutes(app: FastifyInstance): void {
  app.addHook('onClose', async () => discardAllServiceFiles())

  app.get('/api/agendas/:id/file-info', async (request, reply) => {
    const agenda = getAgenda(idParams.parse(request.params).id)
    if (!agenda) return reply.status(404).send({ error: 'Agenda introuvable.' })
    const { files } = collectService(agenda)
    return { mediaCount: files.length, mediaBytes: files.reduce((total, file) => total + file.size, 0) }
  })

  app.get('/api/agendas/:id/file', async (request, reply) => {
    const agenda = getAgenda(idParams.parse(request.params).id)
    if (!agenda) return reply.status(404).send({ error: 'Agenda introuvable.' })
    const name = agenda.name.replace(/[\\/:*?"<>|\p{Cc}]+/gu, ' ').replace(/\s+/g, ' ').trim() || 'Service'
    return reply
      .type('application/vnd.versecast.service')
      .header(
        'content-disposition',
        `attachment; filename="service.${SERVICE_FILE_EXTENSION}"; filename*=UTF-8''${encodeURIComponent(`${name}.${SERVICE_FILE_EXTENSION}`)}`,
      )
      .send(writeServiceFile(collectService(agenda)))
  })

  app.post('/api/services/open', async (request, reply) => {
    try {
      return await receiveServiceFile(request.body as Readable)
    } catch (error) {
      return sendProblem(reply, error)
    }
  })

  app.post('/api/services/open/:token', async (request, reply) => {
    try {
      const { token } = tokenParams.parse(request.params)
      return { ok: true, agenda: await openServiceFile(token, openBody.parse(request.body ?? {}).mode) }
    } catch (error) {
      return sendProblem(reply, error)
    }
  })

  app.delete('/api/services/open/:token', async (request) => {
    discardServiceFile(tokenParams.parse(request.params).token)
    return { ok: true }
  })
}
