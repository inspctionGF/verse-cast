import './load-env.js'
import Fastify from 'fastify'
import fastifyStatic from '@fastify/static'
import fastifyWebsocket from '@fastify/websocket'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_STAGE_ID, moveSongSlide, parseWsMessage, VERSE_CAST_UPLOADS_PREFIX, type SongCue } from '@verse-cast/shared'
import { registerCompression } from './compression.js'
import { ProgramManager } from './display/program-manager.js'
import { StageManager } from './stage/manager.js'
import { WsHub } from './ws/hub.js'
import { SessionManager } from './session/manager.js'
import { registerApiRoutes } from './routes/api.js'
import {
  getAssetsPath,
  getBundledMediaPath,
  getControlDistPath,
  getDocsDistPath,
  getRendererDistPath,
} from './paths.js'
import {
  VERSE_CAST_API_PORT,
  verseCastControlUrl,
  verseCastMonitorUrl,
  verseCastRendererUrl,
} from '@verse-cast/shared'
import { broadcastStageRegistry, broadcastLiveStages } from './stage/broadcast.js'
import { getStageRegistry, onSongLimitsChange } from './settings/stages.js'
import { moveAgendaSongs } from './settings/agendas.js'
import { broadcastSession } from './display/push.js'
import { getSong } from './songs/store.js'
import { assetsDirectoryReady, setLiveMediaSource } from './assets.js'
import { registerControlRoutes } from './routes/control.js'
import { listProposals } from './songs/proposals.js'
import { registerMediaRoutes } from './routes/media.js'
import { registerServiceRoutes } from './routes/services.js'
import { registerTimerRoutes } from './routes/timer.js'
import { TimerManager } from './timer/manager.js'

export interface ServerOptions {
  port?: number
  host?: string
  logger?: boolean
}

export interface VerseCastServer {
  app: ReturnType<typeof Fastify>
  programManager: ProgramManager
  stageManager: StageManager
  sessionManager: SessionManager
  wsHub: WsHub
  port: number
  host: string
}

export async function createServer(options: ServerOptions = {}): Promise<VerseCastServer> {
  const CONTROL_DIST = getControlDistPath()
  const RENDERER_DIST = getRendererDistPath()
  const DOCS_DIST = getDocsDistPath()
  const ASSETS_DIR = getAssetsPath()
  const port = options.port ?? Number(process.env.PORT ?? VERSE_CAST_API_PORT)
  const host = options.host ?? process.env.HOST ?? '0.0.0.0'

  assetsDirectoryReady()

  const programManager = new ProgramManager()
  const timerManager = new TimerManager()
  const sessionManager = new SessionManager()
  const stageManager = new StageManager(timerManager, sessionManager)
  const wsHub = new WsHub()
  const app = Fastify({
    logger: options.logger ?? true,
    bodyLimit: 10 * 1024 * 1024,
  })

  app.setErrorHandler((error: { statusCode?: number; name?: string; message?: string; code?: string }, request, reply) => {
    const statusCode = error.statusCode ?? (error.name === 'ZodError' ? 400 : 500)
    request.log.error(
      { err: error, route: request.url, method: request.method },
      'API error',
    )
    const exposeDetails = statusCode >= 500
    reply.status(statusCode).send({
      error: exposeDetails
        ? `${error.name || 'Error'}: ${error.message || 'Erreur interne du serveur.'}`
        : error.name === 'ZodError'
          ? 'Données invalides : rien n’a été modifié.'
          : error.message || 'Erreur interne du serveur.',
      code: error.code,
      route: request.url,
    })
  })

  registerCompression(app)
  await app.register(fastifyWebsocket)
  await registerApiRoutes(app, programManager, stageManager, sessionManager, wsHub, port)
  const context = { programManager, stageManager, sessionManager, wsHub }
  registerMediaRoutes(app, context)
  setLiveMediaSource(() => stageManager.mediaUrls())
  registerServiceRoutes(app)
  registerTimerRoutes(app, timerManager, context)
  onSongLimitsChange((before, after) => {
    const move = (cue: SongCue): SongCue => {
      const song = cue.slide > 0 ? getSong(cue.id) : null
      return song ? { ...cue, slide: moveSongSlide(song, cue.slide, before, after) } : cue
    }
    stageManager.moveSongs(move)
    programManager.moveSongs(move)
    sessionManager.moveSongs(move)
    moveAgendaSongs(move)
    broadcastSession(context)
  })
  const controller = registerControlRoutes(app, context, timerManager, port)

  if (existsSync(ASSETS_DIR)) {
    await app.register(fastifyStatic, {
      root: ASSETS_DIR,
      prefix: `${VERSE_CAST_UPLOADS_PREFIX}/`,
      decorateReply: false,
      // Un fichier importé a un nom unique et ne change jamais : l'écran ne le redemande pas.
      maxAge: '30d',
      immutable: true,
    })
  }

  await app.register(fastifyStatic, { root: getBundledMediaPath(), prefix: '/fonds/', decorateReply: false })

  if (existsSync(DOCS_DIST)) {
    await app.register(fastifyStatic, { root: DOCS_DIST, prefix: '/docs/', decorateReply: false })
    app.get('/docs', async (_request, reply) => reply.redirect('/docs/'))
  }

  app.get('/ws', { websocket: true }, (socket) => {
    wsHub.add(socket)
    const program = programManager.getProgram()
    const states = stageManager.composeEvery(program)

    wsHub.broadcastStageRegistry(getStageRegistry())
    for (const state of states) {
      wsHub.sync(socket, state, state.stageId)
      socket.send(
        JSON.stringify({
          type: 'stage:state',
          stageId: state.stageId,
          payload: state,
        }),
      )
    }

    socket.send(
      JSON.stringify({
        type: 'session:sync',
        payload: sessionManager.getState(),
      }),
    )

    socket.send(JSON.stringify({ type: 'timer:sync', payload: timerManager.getState() }))
    socket.send(JSON.stringify({ type: 'autoplay:sync', payload: controller.autoplay.getState() }))
    socket.send(JSON.stringify({ type: 'proposals:sync', payload: listProposals() }))

    socket.on('message', (raw) => {
      const message = parseWsMessage(String(raw))
      if (!message) return

      if (message.type === 'client:hello') {
        wsHub.setClientMeta(socket, message.payload)
        broadcastStageRegistry(wsHub)
        broadcastLiveStages(programManager, stageManager, wsHub)
        const program = programManager.getProgram()

        const helloStageId = message.payload.stageId ?? DEFAULT_STAGE_ID
        if (message.payload.role === 'renderer' || message.payload.role === 'monitor') {
          const state = stageManager.composeStageState(helloStageId, program)
          wsHub.sync(socket, state, helloStageId)
          socket.send(
            JSON.stringify({
              type: 'stage:state',
              stageId: helloStageId,
              payload: state,
            }),
          )
        }

        socket.send(
          JSON.stringify({
            type: 'session:sync',
            payload: sessionManager.getState(),
          }),
        )
      }
    })

    socket.on('close', () => {
      wsHub.remove(socket)
    })
  })

  if (existsSync(CONTROL_DIST) && existsSync(RENDERER_DIST)) {
    // Le nom de ces fichiers change avec leur contenu : un téléphone ne les télécharge qu'une fois.
    for (const [root, prefix] of [
      [join(CONTROL_DIST, 'assets'), '/assets/'],
      [join(RENDERER_DIST, 'assets'), '/output/assets/'],
    ] as const) {
      if (existsSync(root)) await app.register(fastifyStatic, { root, prefix, decorateReply: false, maxAge: '365d', immutable: true })
    }

    await app.register(fastifyStatic, {
      root: RENDERER_DIST,
      prefix: '/output/',
      decorateReply: false,
    })

    await app.register(fastifyStatic, {
      root: CONTROL_DIST,
      prefix: '/',
    })

    app.setNotFoundHandler((request, reply) => {
      const pathOnly = request.url.split('?')[0] ?? request.url
      if (pathOnly.startsWith('/api') || pathOnly.startsWith('/ws')) {
        return reply.status(404).send({ error: 'Route introuvable.' })
      }
      if (pathOnly.startsWith('/output')) {
        return reply.sendFile('index.html', RENDERER_DIST)
      }
      if (pathOnly.startsWith(`${VERSE_CAST_UPLOADS_PREFIX}/`)) {
        return reply.status(404).send({ error: 'Fichier introuvable.' })
      }
      return reply.sendFile('index.html', CONTROL_DIST)
    })
  } else {
    app.get('/', async () => ({
      message: 'VerseCast API — mode développement.',
      control: verseCastControlUrl(),
      renderer: verseCastRendererUrl(),
      monitor: verseCastMonitorUrl(),
      defaultStage: DEFAULT_STAGE_ID,
    }))
  }

  return { app, programManager, stageManager, sessionManager, wsHub, port, host }
}

export async function startServer(options: ServerOptions = {}): Promise<VerseCastServer> {
  const server = await createServer(options)

  try {
    await server.app.listen({ port: server.port, host: server.host })
  } catch (error) {
    const nodeError = error as NodeJS.ErrnoException
    if (nodeError.code === 'EADDRINUSE') {
      console.error(
        `\nErreur : le port ${server.port} est déjà utilisé.\n` +
          'Exécutez "npm run ports:free" puis relancez "npm run dev".\n',
      )
    }
    throw error
  }

  console.log(`VerseCast serveur : http://localhost:${server.port}`)
  return server
}
