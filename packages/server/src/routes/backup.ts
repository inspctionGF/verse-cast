import type { FastifyInstance, FastifyReply } from 'fastify'
import { z } from 'zod'
import { BACKUP_CATEGORIES, type BackupCategory } from '@verse-cast/shared'
import { BackupError, getBackupStatus, runBackup, runRestore } from '../backup.js'
import type { DisplayContext } from '../display/push.js'
import { broadcastStageRegistry, broadcastLiveStages } from '../stage/broadcast.js'
import { streamProgress, wantsProgress } from './progress.js'

const categorySchema = z.enum(BACKUP_CATEGORIES as unknown as [BackupCategory, ...BackupCategory[]])
const modeSchema = z.enum(['keep', 'clean'])

const statusQuery = z.object({ folder: z.string().max(1000).optional() })

const backupBody = z.object({
  folder: z.string().min(1).max(1000),
  categories: z.object({
    songs: modeSchema.optional(),
    bibles: modeSchema.optional(),
    media: modeSchema.optional(),
    services: modeSchema.optional(),
    settings: modeSchema.optional(),
  }),
})

const restoreBody = z.object({
  folder: z.string().min(1).max(1000),
  categories: z.array(categorySchema).max(BACKUP_CATEGORIES.length),
})

function sendProblem(reply: FastifyReply, error: unknown) {
  if (error instanceof BackupError) return reply.status(400).send({ error: error.message })
  throw error
}

export function registerBackupRoutes(app: FastifyInstance, { programManager, stageManager, wsHub }: DisplayContext): void {
  app.get('/api/backup', async (request) => {
    const { folder } = statusQuery.parse(request.query)
    return getBackupStatus(folder)
  })

  app.post('/api/backup', async (request, reply) => {
    const body = backupBody.parse(request.body ?? {})
    if (wantsProgress(request)) {
      await streamProgress(reply, (report) => runBackup(body, report))
      return
    }
    try {
      return await runBackup(body)
    } catch (error) {
      return sendProblem(reply, error)
    }
  })

  app.post('/api/backup/restore', async (request, reply) => {
    const body = restoreBody.parse(request.body ?? {})
    const restore = async (report?: Parameters<typeof runRestore>[1]) => {
      const result = await runRestore(body, report)
      if (result.restored.includes('settings')) {
        broadcastStageRegistry(wsHub)
        broadcastLiveStages(programManager, stageManager, wsHub)
      }
      return result
    }
    if (wantsProgress(request)) {
      await streamProgress(reply, (report) => restore(report))
      return
    }
    try {
      return await restore()
    } catch (error) {
      return sendProblem(reply, error)
    }
  })
}
