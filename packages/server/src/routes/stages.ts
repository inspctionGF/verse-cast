import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { backdropDiffers, DEFAULT_STAGE_ID, MAX_LINES_PER_SLIDE, normalizeThemeConfig, OVERLAY_POSITIONS, screenForTheme, type OverlayPosition } from '@verse-cast/shared'
import type { ProgramManager } from '../display/program-manager.js'
import type { StageManager } from '../stage/manager.js'
import type { WsHub } from '../ws/hub.js'
import {
  applyStageThemeSave,
  createStage,
  deleteStage,
  getPreviewStageId,
  getStageById,
  getStageTheme,
  clearStageThemeDraft,
  getStageThemeDraft,
  reorderStages,
  saveStageThemeDraft,
  setLiveStageIds,
  setPreviewStageId,
  updateStage,
} from '../settings/stages.js'
import { broadcastLiveStages, broadcastStageRegistry, getRuntimeStageResponse } from '../stage/broadcast.js'
import { getNdiStateForStage } from '../ndi/state.js'
import { themeConfigSchema } from './schemas.js'

const stageIdsBody = z.object({
  stageIds: z.array(z.string().min(1)).optional(),
})

const stageRoleSchema = z.enum(['public', 'scene', 'horloge'])

const createStageBody = z.object({
  name: z.string().min(1),
  templateStageId: z.string().optional(),
  role: stageRoleSchema.default('public'),
})

const hexColor = z.string().regex(/^#[\da-f]{6}$/i)
const mediaUrl = z.string().regex(/^\/(uploads|fonds)\/[\w.-]+$/).nullable()
const ratio = z.number().min(0).max(1)

const screenSchema = z.object({
  background: z.object({ mode: z.enum(['theme', 'color', 'image']), color: hexColor, url: mediaUrl, opacity: ratio }),
  alwaysBackground: z.boolean(),
  welcome: z.enum(['start', 'always', 'never']).optional(),
  overlay: z.object({
    enabled: z.boolean(),
    url: mediaUrl,
    position: z.enum(OVERLAY_POSITIONS.map((item) => item.id) as [OverlayPosition, ...OverlayPosition[]]),
    scale: z.number().min(1).max(100),
    opacity: ratio,
    blur: z.number().min(0).max(100),
    marginX: z.number().min(-2000).max(2000),
    marginY: z.number().min(-2000).max(2000),
  }),
})

const updateStageBody = z.object({
  screen: screenSchema.optional(),
  name: z.string().min(1).optional(),
  role: stageRoleSchema.optional(),
  enabled: z.boolean().optional(),
  themeId: z.string().optional(),
  themeOverrides: themeConfigSchema.partial().optional(),
  contentOverride: z
    .object({
      translation: z.string().nullable().optional(),
      dual: z.boolean().nullable().optional(),
      secondaryTranslation: z.string().nullable().optional(),
      layout: z.enum(['single', 'dual', 'inherit']).optional(),
      verses: z.enum(['show', 'hide']).optional(),
      songs: z.enum(['program', 'lyrics', 'both', 'translation', 'hide']).optional(),
      songLines: z.number().int().min(0).max(MAX_LINES_PER_SLIDE).nullable().optional(),
    })
    .optional(),
  output: z
    .object({
      transparent: z.boolean().optional(),
      width: z.number().int().min(320).max(7680).optional(),
      height: z.number().int().min(240).max(4320).optional(),
    })
    .optional(),
  ndi: z
    .object({
      enabled: z.boolean().optional(),
      sourceName: z.string().trim().min(1, 'Indiquez un nom de source NDI.').max(60).optional(),
    })
    .optional(),
  electron: z
    .object({
      openOnStart: z.boolean().optional(),
      displayIds: z.array(z.string().min(1)).max(64).optional(),
      lastDisplayIds: z.array(z.string().min(1)).max(64).optional(),
    })
    .optional(),
})

const reorderStagesBody = z.object({
  ids: z.array(z.string().min(1)),
})

const liveStageIdsBody = z.object({
  stageIds: z.array(z.string().min(1)),
})

const stageThemeBody = z.object({
  themeId: z.string().min(1),
})

const stageThemePreviewBody = z.object({
  theme: themeConfigSchema,
  themeId: z.string().min(1).optional(),
  live: z.boolean().default(true),
})

const stageNdiBody = z.object({
  enabled: z.boolean(),
})

function patchAffectsDisplay(body: z.infer<typeof updateStageBody>): boolean {
  return (
    body.name !== undefined ||
    body.enabled !== undefined ||
    body.role !== undefined ||
    body.screen !== undefined ||
    body.themeId !== undefined ||
    body.themeOverrides !== undefined ||
    body.contentOverride !== undefined ||
    body.output !== undefined
  )
}

export function registerStageRoutes(
  app: FastifyInstance,
  programManager: ProgramManager,
  stageManager: StageManager,
  wsHub: WsHub,
): void {
  app.get('/api/stages', async () => getRuntimeStageResponse(programManager, stageManager))

  app.get('/api/monitor/state', async (request, reply) => {
    const query = z.object({ stage: z.string().optional() }).parse(request.query)
    const stageId = query.stage ?? DEFAULT_STAGE_ID
    if (!getStageById(stageId)) {
      return reply.status(404).send({ error: 'Sortie introuvable.' })
    }
    const program = programManager.getProgram()
    return {
      registry: stageManager.getRegistry(),
      program,
      state: stageManager.composeStageState(stageId, program),
    }
  })

  app.post('/api/stages', async (request, reply) => {
    try {
      const body = createStageBody.parse(request.body ?? {})
      const stage = createStage(body.name, body.templateStageId, body.role)
      broadcastStageRegistry(wsHub)
      return { ok: true, stage, ...getRuntimeStageResponse(programManager, stageManager) }
    } catch (error) {
      return reply.status(400).send({
        error: error instanceof Error ? error.message : 'Impossible de créer la sortie.',
      })
    }
  })

  app.patch('/api/stages/:id', async (request, reply) => {
    const { id } = request.params as { id: string }
    try {
      const body = updateStageBody.parse(request.body ?? {})
      const sourceName = body.ndi?.sourceName?.toLowerCase()
      const twin = stageManager.getRegistry().stages.find((item) => item.id !== id && item.ndi.sourceName.toLowerCase() === sourceName)
      if (twin && sourceName !== getStageById(id)?.ndi.sourceName.toLowerCase()) {
        return reply.status(409).send({ error: `La sortie « ${twin.name} » utilise déjà ce nom NDI.` })
      }
      const stage = updateStage(id, body)
      if (!stage) {
        return reply.status(404).send({ error: 'Sortie introuvable.' })
      }
      broadcastStageRegistry(wsHub)
      if (patchAffectsDisplay(body)) {
        broadcastLiveStages(programManager, stageManager, wsHub, 'display:theme', [id])
      }
      return { ok: true, stage, ...getRuntimeStageResponse(programManager, stageManager) }
    } catch (error) {
      return reply.status(400).send({
        error: error instanceof Error ? error.message : 'Mise à jour impossible.',
      })
    }
  })

  app.delete('/api/stages/:id', async (request, reply) => {
    const { id } = request.params as { id: string }
    try {
      deleteStage(id)
      broadcastStageRegistry(wsHub)
      broadcastLiveStages(programManager, stageManager, wsHub, 'display:theme')
      return { ok: true, ...getRuntimeStageResponse(programManager, stageManager) }
    } catch (error) {
      return reply.status(400).send({
        error: error instanceof Error ? error.message : 'Suppression impossible.',
      })
    }
  })

  app.post('/api/stages/reorder', async (request, reply) => {
    try {
      const { ids } = reorderStagesBody.parse(request.body ?? {})
      const stages = reorderStages(ids)
      broadcastStageRegistry(wsHub)
      return { ok: true, stages }
    } catch (error) {
      return reply.status(400).send({
        error: error instanceof Error ? error.message : 'Ordre invalide.',
      })
    }
  })

  app.post('/api/stages/preview', async (request, reply) => {
    const body = z.object({ stageId: z.string().min(1) }).parse(request.body ?? {})
    try {
      const registry = setPreviewStageId(body.stageId)
      broadcastStageRegistry(wsHub)
      return { ok: true, registry }
    } catch (error) {
      return reply.status(400).send({
        error: error instanceof Error ? error.message : 'Sortie introuvable.',
      })
    }
  })

  app.post('/api/stages/live', async (request, reply) => {
    try {
      const { stageIds } = liveStageIdsBody.parse(request.body ?? {})
      const registry = setLiveStageIds(stageIds)
      broadcastStageRegistry(wsHub)
      broadcastLiveStages(programManager, stageManager, wsHub)
      return { ok: true, registry }
    } catch (error) {
      return reply.status(400).send({
        error: error instanceof Error ? error.message : 'Sorties actives invalides.',
      })
    }
  })

  app.post('/api/stages/:id/sync', async (request, reply) => {
    const { id } = request.params as { id: string }
    if (!getStageById(id)) {
      return reply.status(404).send({ error: 'Sortie introuvable.' })
    }
    const states = broadcastLiveStages(programManager, stageManager, wsHub, 'stage:state', [id])
    return { ok: true, state: states[0] ?? null }
  })

  app.get('/api/stages/:id/theme', async (request, reply) => {
    const { id } = request.params as { id: string }
    const { themeId } = z.object({ themeId: z.string().min(1).optional() }).parse(request.query ?? {})
    if (!getStageById(id)) {
      return reply.status(404).send({ error: 'Sortie introuvable.' })
    }
    const stage = getStageById(id)!
    const activeThemeId = themeId ?? stage.themeId
    return {
      stageId: id,
      themeId: activeThemeId,
      theme: getStageTheme(id, activeThemeId, { editing: true }),
      draft: getStageThemeDraft(id, activeThemeId),
    }
  })

  app.post('/api/stages/:id/theme', async (request, reply) => {
    const { id } = request.params as { id: string }
    const { themeId } = stageThemeBody.parse(request.body ?? {})
    const stage = applyStageThemeSave(id, themeId)
    if (!stage) {
      return reply.status(404).send({ error: 'Sortie ou thème introuvable.' })
    }
    broadcastStageRegistry(wsHub)
    const states = broadcastLiveStages(programManager, stageManager, wsHub, 'display:theme', [id])
    return { ok: true, stage, states }
  })

  app.post('/api/stages/:id/theme/preview', async (request, reply) => {
    const { id } = request.params as { id: string }
    const stage = getStageById(id)
    if (!stage) {
      return reply.status(404).send({ error: 'Sortie introuvable.' })
    }
    const { theme, themeId, live } = stageThemePreviewBody.parse(request.body ?? {})
    const activeId = themeId ?? stage.themeId
    const normalized = normalizeThemeConfig(theme)
    const before = getStageTheme(id)
    const draft = saveStageThemeDraft(id, activeId, normalized, live)
    // Un fond retouché « en direct » doit se voir, même si la sortie avait une couleur.
    if (live && stage.screen?.background.mode === 'color' && activeId === stage.themeId && backdropDiffers(before, getStageTheme(id))) {
      updateStage(id, { screen: screenForTheme(stage.screen) })
      broadcastStageRegistry(wsHub)
    }
    const states = broadcastLiveStages(programManager, stageManager, wsHub, 'display:theme', [id])
    return { ok: true, draft, states, state: states[0] }
  })

  app.delete('/api/stages/:id/theme/draft', async (request, reply) => {
    const { id } = request.params as { id: string }
    if (!getStageById(id)) {
      return reply.status(404).send({ error: 'Sortie introuvable.' })
    }
    clearStageThemeDraft(id)
    broadcastLiveStages(programManager, stageManager, wsHub, 'display:theme', [id])
    return { ok: true, theme: getStageTheme(id) }
  })

  app.get('/api/stages/:id/ndi', async (request, reply) => {
    const { id } = request.params as { id: string }
    if (!getStageById(id)) {
      return reply.status(404).send({ error: 'Sortie introuvable.' })
    }
    return getNdiStateForStage(id)
  })

  app.patch('/api/stages/:id/ndi', async (request, reply) => {
    const { id } = request.params as { id: string }
    const { enabled } = stageNdiBody.parse(request.body ?? {})
    const stage = updateStage(id, {
      ndi: {
        ...(getStageById(id)?.ndi ?? { sourceName: 'VerseCast', enabled: false }),
        enabled,
      },
    })
    if (!stage) {
      return reply.status(404).send({ error: 'Sortie introuvable.' })
    }
    const state = getNdiStateForStage(id)
    wsHub.broadcast({ type: 'ndi:stage:state', stageId: id, payload: state })
    return { ok: true, stage, ndi: state }
  })
}

export { getPreviewStageId }
