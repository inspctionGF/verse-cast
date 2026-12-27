import { existsSync, statfsSync } from 'node:fs'
import { join } from 'node:path'
import type { Readable } from 'node:stream'
import type { FastifyInstance, FastifyReply } from 'fastify'
import { z } from 'zod'
import { DEFAULT_OSC, SONG_SECTIONS, type ReadinessReport, type SongSectionId } from '@verse-cast/shared'
import { Controller } from '../control/controller.js'
import { listObsScenes, ObsError, saveObsSource } from '../control/obs.js'
import { OscReceiver } from '../control/osc.js'
import type { DisplayContext } from '../display/push.js'
import { resolveTarget } from '../display/resolve.js'
import { Journal } from '../journal.js'
import { getAssetsPath } from '../paths.js'
import { readSettingsFile, writeSettingsFile } from '../settings/file.js'
import { getStageRegistry, getStageTheme } from '../settings/stages.js'
import { findEasyWorship, importEasyWorshipFiles, importEasyWorshipFolder } from '../songs/easyworship.js'
import { listProposals, removeProposal } from '../songs/proposals.js'
import { SongInvalidError } from '../songs/store.js'
import type { TimerManager } from '../timer/manager.js'
import { stageIdsBody } from './schemas.js'

const commandBody = z.union([
  z.object({ type: z.literal('next'), transition: z.enum(['cut', 'fade']).optional() }),
  z.object({ type: z.enum(['previous', 'black', 'clear', 'rundown', 'autoplay', 'timer-toggle', 'timer-stop', 'timer-step']) }),
  z.object({ type: z.literal('slide'), value: z.number().int().min(1) }),
  z.object({ type: z.literal('section'), value: z.enum(SONG_SECTIONS.map((item) => item.id) as [SongSectionId, ...SongSectionId[]]) }),
  z.object({ type: z.literal('timer-add'), value: z.number().min(-600).max(600) }),
])

const autoplayBody = stageIdsBody.extend({
  songId: z.string().min(1),
  slide: z.number().int().min(0).default(0),
  mode: z.enum(['timed', 'interval']),
  seconds: z.number().min(1).max(600),
  loop: z.boolean().default(false),
  restart: z.boolean().default(false),
  dual: z.boolean().default(false),
})

const obsBody = z.object({
  host: z.string().trim().regex(/^[\w.-]+$/).max(200),
  port: z.number().int().min(1).max(65535),
  /** Absent : mot de passe déjà enregistré. */
  password: z.string().max(200).optional(),
})

const obsSourceBody = obsBody.extend({
  scene: z.string().min(1).max(300),
  name: z.string().trim().min(1).max(200),
  url: z.string().url().regex(/^https?:/),
  width: z.number().int().min(320).max(7680),
  height: z.number().int().min(240).max(4320),
  fps: z.number().int().min(1).max(60).default(30),
  fit: z.enum(['contain', 'stretch', 'none']).default('contain'),
  locked: z.boolean().default(false),
})

const udpPort = z.number().int().min(1024).max(65535)
const oscBody = z.object({
  enabled: z.boolean(),
  port: udpPort,
  lan: z.boolean().default(DEFAULT_OSC.lan),
  perSecond: z.number().int().min(1).max(1000).default(DEFAULT_OSC.perSecond),
  feedback: z.boolean().default(DEFAULT_OSC.feedback),
  feedbackPort: udpPort.default(DEFAULT_OSC.feedbackPort),
})
const MAX_EASYWORSHIP_BYTES = 400 * 1024 * 1024

export function registerControlRoutes(app: FastifyInstance, context: DisplayContext, timer: TimerManager, port: number): Controller {
  const controller = new Controller(context, timer)
  const journal = new Journal(context.programManager)
  journal.watch(app)
  const osc = new OscReceiver((command) => {
    if (controller.run(command) === null) journal.command('osc', command)
  })
  const followProgram = context.programManager.onChange
  context.programManager.onChange = (program) => {
    followProgram?.(program)
    osc.sendState(program.mode === 'verse' ? (program.reference ?? '') : '', program.mode === 'black')
  }
  app.addHook('onReady', () => osc.restart())
  app.addHook('onClose', async () => {
    controller.autoplay.stop()
    await osc.close()
  })

  app.post('/api/command', async (request, reply) => {
    const error = controller.run(commandBody.parse(request.body ?? {}))
    return error ? reply.status(409).send({ error }) : { ok: true }
  })

  app.post('/api/autoplay', async (request, reply) =>
    controller.autoplay.start(autoplayBody.parse(request.body ?? {}))
      ? { ok: true, autoplay: controller.autoplay.getState() }
      : reply.status(404).send({ error: 'Chant introuvable.' }),
  )
  app.delete('/api/autoplay', async () => {
    controller.autoplay.stop()
    return { ok: true }
  })

  app.get('/api/journal', async () => ({ entries: journal.list() }))
  app.delete('/api/journal', async () => {
    journal.clear()
    return { ok: true }
  })

  app.get('/api/osc', async () => osc.getStatus())
  app.put('/api/osc', async (request) => osc.configure(oscBody.parse(request.body ?? {})))

  // --- OBS -----------------------------------------------------------------------------------

  const toConnection = ({ host, port, password }: z.infer<typeof obsBody>) => ({ host, port, password: password ?? readSettingsFile().obs?.password ?? '' })
  const sendObsProblem = (reply: FastifyReply, error: unknown) => {
    if (error instanceof ObsError) return reply.status(400).send({ error: error.message })
    throw error
  }

  app.get('/api/obs', async () => {
    const { obs } = readSettingsFile()
    return { host: obs?.host ?? '127.0.0.1', port: obs?.port ?? 4455, hasPassword: Boolean(obs?.password) }
  })

  app.post('/api/obs/scenes', async (request, reply) => {
    const connection = toConnection(obsBody.parse(request.body ?? {}))
    try {
      const scenes = await listObsScenes(connection)
      writeSettingsFile({ ...readSettingsFile(), obs: connection })
      return scenes
    } catch (error) {
      return sendObsProblem(reply, error)
    }
  })

  app.post('/api/obs/source', async (request, reply) => {
    const { scene, name, url, width, height, fps, fit, locked, ...body } = obsSourceBody.parse(request.body ?? {})
    try {
      return { ok: true, result: await saveObsSource(toConnection(body), { scene, name, url, width, height, fps, fit, locked }) }
    } catch (error) {
      return sendObsProblem(reply, error)
    }
  })

  // --- Vérification avant le culte -----------------------------------------------------------

  app.get('/api/readiness', async (): Promise<ReadinessReport> => {
    const stages = getStageRegistry().stages.filter((stage) => stage.enabled)
    const content = JSON.stringify(stages.map((stage) => [getStageTheme(stage.id), stage.screen]))
    const files = [...new Set([...content.matchAll(/\/uploads\/([\w.-]+)/g)].map((match) => match[1]!))]
    let freeMegabytes: number | null = null
    try {
      const { bavail, bsize } = statfsSync(getAssetsPath())
      freeMegabytes = Math.floor((bavail * bsize) / 1024 / 1024)
    } catch {
      // Information facultative.
    }
    return {
      missingItems: context.sessionManager.getQueue().filter((item) => !resolveTarget(item)).map((item) => item.reference),
      missingMedia: files.filter((file) => !existsSync(join(getAssetsPath(), file))),
      freeMegabytes,
      port,
    }
  })

  // --- Chants : EasyWorship et propositions ----------------------------------------------------

  app.get('/api/songs/easyworship', async () => ({ found: findEasyWorship() !== null }))

  app.post('/api/songs/easyworship', async (request, reply) => {
    const { songs } = z.object({ songs: z.coerce.number().int().min(1).optional() }).parse(request.query)
    try {
      if (songs === undefined) {
        const folder = findEasyWorship()
        return folder ? { ok: true, ...importEasyWorshipFolder(folder) } : reply.status(404).send({ error: 'EasyWorship n’est pas sur cet ordinateur.' })
      }
      // Songs.db puis SongWords.db, à la suite dans la même requête.
      const chunks: Buffer[] = []
      let size = 0
      for await (const chunk of request.body as Readable) {
        size += (chunk as Buffer).length
        if (size > MAX_EASYWORSHIP_BYTES) return reply.status(400).send({ error: 'Bases EasyWorship trop volumineuses.' })
        chunks.push(chunk as Buffer)
      }
      const bytes = Buffer.concat(chunks)
      return { ok: true, ...importEasyWorshipFiles(bytes.subarray(0, songs), bytes.subarray(songs)) }
    } catch (error) {
      if (error instanceof SongInvalidError) return reply.status(400).send({ error: error.message })
      throw error
    }
  })

  app.get('/api/songs/proposals', async () => ({ proposals: listProposals() }))
  app.delete('/api/songs/proposals/:id', async (request) => {
    const proposals = removeProposal((request.params as { id: string }).id)
    context.wsHub.broadcast({ type: 'proposals:sync', payload: proposals })
    return { ok: true, proposals }
  })

  return controller
}
