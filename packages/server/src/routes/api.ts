import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { isVerseInQueue, MAX_ITEM_MINUTES, MAX_QUEUE_ITEMS, MAX_SAVED_CURVES, mergeLiveOrder, normalizeThemeConfig } from '@verse-cast/shared'
import type { ProgramManager } from '../display/program-manager.js'
import { broadcastSession, pushDisplay, releaseTimer, playNextInQueue } from '../display/push.js'
import { missingTargetMessage, resolveSongVerses, resolveTarget, songForStage } from '../display/resolve.js'
import type { SessionManager } from '../session/manager.js'
import type { StageManager } from '../stage/manager.js'
import type { WsHub } from '../ws/hub.js'
import {
  getChapterVerses,
  listBooks,
  listTranslations,
  resolveReference,
  searchVerses,
  searchVersesAll,
} from '../db.js'
import { getNetworkInfo } from '../network.js'
import {
  getActiveTheme,
  getActiveThemeId,
  getThemeDraft,
  listThemePresets,
  deleteCustomTheme,
  saveCustomTheme,
  saveThemeDraft,
  setActiveThemeId,
  updateCustomTheme,
} from '../settings/themes.js'
import { getPreviewStageId, getStageById, saveStageThemeDraft, setStageThemeId } from '../settings/stages.js'
import { deleteMedia, listMedia, saveAsset } from '../assets.js'
import { listGoogleFontFamilies } from '../fonts/google-fonts.js'
import {
  getNdiState,
  getNdiStates,
  initNdiFromPreferences,
  setNdiDesktopInfo,
  setNdiEnabled,
  setNdiRuntime,
  refreshNdiPreferences,
} from '../ndi/state.js'
import { getAppPreferences, persistNdiEnabled, setAppPreferences } from '../settings/preferences.js'
import {
  deleteAgenda,
  getAgenda,
  listAgendas,
  saveAgenda,
  updateAgenda,
} from '../settings/agendas.js'
import { getSong } from '../songs/store.js'
import { broadcastLiveStages, getRuntimeStageResponse } from '../stage/broadcast.js'
import { registerStageRoutes } from './stages.js'
import { registerCompanionRoutes } from './companion.js'
import { findServiceProblems } from '../services/service-check.js'
import { bundleAgenda, importAgendaBundle } from '../songs/agenda-bundle.js'
import { registerSongRoutes } from './songs.js'
import { registerSongbookRoutes } from './songbooks.js'
import { registerBibleRoutes } from './bibles.js'
import { registerCatalogRoutes } from './catalog.js'
import { registerBackupRoutes } from './backup.js'
import { bezierSchema, songCueSchema, stageIdsBody, themeConfigSchema, transitionSchema, slideCardSchema } from './schemas.js'

const translationQuery = z.object({
  translation: z.string().default('LSG'),
})

const searchAllQuery = z.object({
  q: z.string().min(1),
  limit: z.coerce.number().min(1).max(50).default(30),
})

const searchQuery = z.object({
  q: z.string().min(1),
  translation: z.string().default('LSG'),
  limit: z.coerce.number().min(1).max(50).default(30),
})

const verseQuery = z.object({
  ref: z.string().min(1),
  translation: z.string().default('LSG'),
})

const versePreviewQuery = z.object({
  ref: z.string().default(''),
  song: z.string().min(1).optional(),
  slide: z.coerce.number().int().min(0).default(0),
  translation: z.string().default('LSG'),
  dual: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .optional()
    .transform((value) => value === true || value === 'true'),
  secondaryTranslation: z.string().optional(),
  /** Sortie suivie : son nombre de lignes s'applique au chant. */
  stage: z.string().optional(),
  /** Annonce ou média, en JSON. */
  card: z.string().max(5000).optional(),
})

const chapterQuery = z.object({
  book: z.coerce.number().min(1).max(66),
  chapter: z.coerce.number().min(1),
  translation: z.string().default('LSG'),
})

const displayBody = stageIdsBody.extend({
  translation: z.string().default('LSG'),
  ref: z.string().default(''),
  song: songCueSchema.optional(),
  card: slideCardSchema.optional(),
  dual: z.boolean().default(false),
  secondaryTranslation: z.string().optional(),
  transition: transitionSchema.optional(),
})

const nextBody = stageIdsBody.extend({ transition: transitionSchema.optional() })
const clearBody = stageIdsBody.extend({ toggle: z.boolean().optional() })

const queueBody = stageIdsBody.extend({
  ref: z.string().default(''),
  song: songCueSchema.optional(),
  card: slideCardSchema.optional(),
  translation: z.string().default('LSG'),
  dual: z.boolean().default(false),
  secondaryTranslation: z.string().optional(),
  /** Ajoute même si le verset est déjà dans le déroulé. */
  repeat: z.boolean().optional(),
})

const queueBatchBody = z.object({ items: z.array(queueBody).min(1) })

const themeBody = z.object({
  themeId: z.string().min(1),
})

const queueReorderBody = z.object({
  ids: z.array(z.string().min(1)),
})

const ndiBody = z.object({
  enabled: z.boolean(),
})

const ndiRuntimeBody = stageIdsBody.extend({
  running: z.boolean(),
  lastError: z.string().nullable().optional(),
  telemetry: z
    .object({
      renderFps: z.number(),
      sendFps: z.number(),
      droppedFrames: z.number(),
      sendFailures: z.number(),
      avgFrameMs: z.number(),
      p95FrameMs: z.number(),
      updatedAt: z.string(),
    })
    .nullable()
    .optional(),
})

const ndiInfoBody = z.object({
  installed: z.boolean(),
  moduleVersion: z.string().nullable().optional(),
  appVersion: z.string().nullable().optional(),
  installPath: z.string().nullable().optional(),
})

const preferencesBody = z.object({
  ndiAutoStart: z.boolean().optional(),
  companionLock: z.boolean().optional(),
  ccliLicense: z.string().trim().max(30).optional(),
  autoplay: z.object({ seconds: z.number().int().min(1).max(600), loop: z.boolean(), fromStart: z.boolean() }).optional(),
  paste: z
    .object({
      tidy: z.boolean(),
      lines: z.number().int().min(1).max(12),
      capitalizeLines: z.boolean(),
      capitalizeNames: z.boolean(),
      names: z.array(z.string().trim().min(1).max(60)).max(200),
      plainCharacters: z.boolean(),
    })
    .optional(),
  motionCurves: z.array(z.object({ name: z.string().trim().min(1).max(40), easing: bezierSchema })).max(MAX_SAVED_CURVES).optional(),
})

const saveThemeBody = z.object({
  name: z.string().min(1),
  theme: themeConfigSchema,
})

const previewThemeBody = z.object({
  theme: themeConfigSchema,
  themeId: z.string().min(1).optional(),
  stageId: z.string().optional(),
})

const updateThemeBody = z.object({
  name: z.string().min(1),
  theme: themeConfigSchema,
})

const assetBody = z.object({
  filename: z.string().min(1),
  data: z.string().min(1),
})

const agendaVerseItemBody = stageIdsBody.extend({
  id: z.string().regex(/^[\w-]{1,100}$/).optional(),
  kind: z.enum(['section', 'step']).optional(),
  card: slideCardSchema.optional(),
  minutes: z.number().min(0).max(MAX_ITEM_MINUTES).optional(),
  reference: z.string().min(1).max(300),
  translation: z.string().default('LSG'),
  dual: z.boolean().default(false),
  secondaryTranslation: z.string().optional(),
  song: songCueSchema.optional(),
  note: z.string().max(500).optional(),
})

/** Vide : pas d'heure de début. */
const startsAtBody = z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d)?$/)

const saveAgendaBody = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  startsAt: startsAtBody.optional(),
  template: z.boolean().optional(),
  items: z.array(agendaVerseItemBody).max(500).default([]),
})

const updateAgendaBody = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  startsAt: startsAtBody.optional(),
  template: z.boolean().optional(),
  items: z.array(agendaVerseItemBody).max(500).optional(),
})

function broadcastNdiStates(wsHub: WsHub): void {
  for (const state of getNdiStates()) {
    if (state.stageId) {
      wsHub.broadcast({ type: 'ndi:stage:state', stageId: state.stageId, payload: state })
    }
    wsHub.broadcast({ type: 'ndi:state', payload: state })
  }
}

export async function registerApiRoutes(
  app: FastifyInstance,
  programManager: ProgramManager,
  stageManager: StageManager,
  sessionManager: SessionManager,
  wsHub: WsHub,
  port: number,
): Promise<void> {
  registerStageRoutes(app, programManager, stageManager, wsHub)
  await registerCompanionRoutes(app, programManager, stageManager, sessionManager, wsHub)
  registerSongRoutes(app)
  registerSongbookRoutes(app)
  registerBibleRoutes(app)
  registerCatalogRoutes(app)
  initNdiFromPreferences()
  const context = { programManager, stageManager, sessionManager, wsHub }
  registerBackupRoutes(app, context)

  app.get('/api/health', async () => ({ ok: true }))

  app.get('/api/diagnostics', async () => {
    const diag: Record<string, unknown> = {
      ok: true,
      nodeVersion: process.versions.node,
      electronRunAsNode: process.env.ELECTRON_RUN_AS_NODE === '1',
      modulesAbi: process.versions.modules,
      platform: process.platform,
      arch: process.arch,
      env: {
        VERSE_CAST_ROOT: process.env.VERSE_CAST_ROOT ?? null,
        BIBLE_DB_PATH: process.env.BIBLE_DB_PATH ?? null,
        SETTINGS_PATH: process.env.SETTINGS_PATH ?? null,
      },
    }
    try {
      const translations = listTranslations()
      diag.translationsCount = translations.length
      diag.translations = translations.map((item) => item.code)
    } catch (error) {
      diag.ok = false
      diag.dbError = error instanceof Error ? `${error.name}: ${error.message}` : String(error)
    }
    return diag
  })

  app.get('/api/network', async () => getNetworkInfo(port))

  app.get('/api/translations', async () => listTranslations())

  app.get('/api/books', async (request) => {
    const { translation } = translationQuery.parse(request.query)
    return listBooks(translation)
  })

  app.get('/api/search', async (request) => {
    const { q, translation, limit } = searchQuery.parse(request.query)
    return searchVerses(translation, q, limit)
  })

  app.get('/api/search/all', async (request) => {
    const { q, limit } = searchAllQuery.parse(request.query)
    return searchVersesAll(q, limit)
  })

  app.get('/api/verse', async (request, reply) => {
    const { ref, translation } = verseQuery.parse(request.query)
    const verses = resolveReference(translation, ref)
    if (!verses || verses.length === 0) {
      return reply.status(404).send({ error: 'Référence introuvable.' })
    }
    return verses
  })

  app.get('/api/verse/preview', async (request, reply) => {
    const { ref, song, slide, card, stage, ...options } = versePreviewQuery.parse(request.query)
    const target = { ...options, reference: ref, song: song ? { id: song, slide } : undefined, card: card ? slideCardSchema.parse(JSON.parse(card)) : undefined }
    const resolved = resolveTarget(target)
    if (!resolved) {
      return reply.status(404).send({ error: missingTargetMessage(target) })
    }
    if (resolved.song && stage) {
      return resolveSongVerses(songForStage(resolved.song, getStageById(stage)?.contentOverride?.songLines), resolved.reference, options.dual)
    }
    return { verses: resolved.verses, layout: resolved.layout }
  })

  app.get('/api/chapter', async (request) => {
    const { book, chapter, translation } = chapterQuery.parse(request.query)
    return getChapterVerses(translation, book, chapter)
  })

  app.get('/api/fonts/google', async (_request, reply) => {
    try {
      const families = await listGoogleFontFamilies()
      return { families }
    } catch {
      return reply.status(502).send({ error: 'Catalogue Google Fonts indisponible.' })
    }
  })

  app.get('/api/themes', async () => ({
    activeThemeId: getActiveThemeId(),
    presets: listThemePresets(),
    activeTheme: getActiveTheme(),
    themeDraft: getThemeDraft(),
    previewStageId: getPreviewStageId(),
  }))

  app.post('/api/themes/active', async (request, reply) => {
    const { themeId } = themeBody.parse(request.body ?? {})
    const preset = setActiveThemeId(themeId)
    if (!preset) {
      return reply.status(404).send({ error: 'Thème introuvable.' })
    }
    const previewStageId = getPreviewStageId()
    setStageThemeId(previewStageId, themeId)
    const states = broadcastLiveStages(
      programManager,
      stageManager,
      wsHub,
      'display:theme',
      [previewStageId],
    )
    return { ok: true, preset, state: states[0], states }
  })

  app.post('/api/themes/draft', async (request) => {
    const { theme, themeId } = previewThemeBody.parse(request.body ?? {})
    const activeId = themeId ?? getActiveThemeId()
    const normalized = normalizeThemeConfig(theme)
    const draft = saveThemeDraft(activeId, normalized)
    return { ok: true, draft }
  })

  app.post('/api/themes/preview', async (request) => {
    const { theme, themeId, stageId } = previewThemeBody.parse(request.body ?? {})
    const targetStageId = stageId ?? getPreviewStageId()
    const activeId = themeId ?? getActiveThemeId()
    const normalized = normalizeThemeConfig(theme)
    const draft = saveStageThemeDraft(targetStageId, activeId, normalized)
    const states = broadcastLiveStages(
      programManager,
      stageManager,
      wsHub,
      'display:theme',
      [targetStageId],
    )
    return { ok: true, state: states[0], states, draft }
  })

  app.put('/api/themes/:id', async (request, reply) => {
    const { id } = request.params as { id: string }
    const body = updateThemeBody.parse(request.body ?? {})
    let preset: ReturnType<typeof updateCustomTheme>
    try {
      preset = updateCustomTheme(id, body.name, body.theme)
    } catch (error) {
      if (error instanceof Error && error.name === 'ThemeNameExistsError') {
        return reply.status(409).send({ error: error.message })
      }
      throw error
    }
    if (!preset) {
      return reply.status(404).send({ error: 'Thème introuvable.' })
    }
    const states = broadcastLiveStages(programManager, stageManager, wsHub, 'display:theme')
    return { ok: true, preset, state: states[0], states }
  })

  app.delete('/api/themes/:id', async (request, reply) => {
    const { id } = request.params as { id: string }
    if (!deleteCustomTheme(id)) {
      return reply.status(404).send({ error: 'Seuls les thèmes personnalisés peuvent être supprimés.' })
    }
    wsHub.broadcastStageRegistry(stageManager.getRegistry())
    broadcastLiveStages(programManager, stageManager, wsHub, 'display:theme')
    return { ok: true }
  })

  app.post('/api/themes', async (request, reply) => {
    try {
      const body = saveThemeBody.parse(request.body ?? {})
      const preset = saveCustomTheme(body.name, body.theme)
      return { ok: true, preset }
    } catch (error) {
      if (error instanceof Error && error.name === 'ThemeNameExistsError') {
        return reply.status(409).send({ error: error.message })
      }
      throw error
    }
  })

  app.post('/api/assets', { bodyLimit: 10 * 1024 * 1024 }, async (request, reply) => {
    try {
      const body = assetBody.parse(request.body ?? {})
      const asset = saveAsset(body.filename, body.data)
      return { ok: true, ...asset }
    } catch (error) {
      return reply.status(400).send({
        error: error instanceof Error ? error.message : 'Erreur upload.',
      })
    }
  })

  app.get('/api/assets', async () => ({ media: listMedia() }))

  app.delete('/api/assets', async (request) => {
    const { urls } = z.object({ urls: z.array(z.string()).max(1000).optional() }).parse(request.body ?? {})
    return { ok: true, ...deleteMedia(urls) }
  })

  app.get('/api/queue', async () => ({ queue: sessionManager.getQueue() }))

  app.post('/api/queue', async (request, reply) => {
    const body = queueBody.parse(request.body ?? {})
    let reference = body.ref
    if (body.song || body.card) {
      const target = { ...body, reference }
      const resolved = resolveTarget(target)
      if (!resolved) return reply.status(404).send({ ok: false, error: missingTargetMessage(target) })
      reference = resolved.reference
    }
    if (!reference) {
      return reply.status(400).send({ ok: false, error: 'Référence requise.' })
    }
    if (sessionManager.isQueueFull() && (body.song || body.card || body.repeat || !isVerseInQueue(reference, sessionManager.getQueue()))) {
      return reply.status(409).send({ ok: false, error: `Le déroulé est plein (${MAX_QUEUE_ITEMS} éléments).` })
    }
    const queue = sessionManager.addToQueue(
      reference,
      body.translation,
      body.dual,
      body.secondaryTranslation,
      body.song,
      body.stageIds,
      body.repeat,
      body.card,
    )
    if (!queue) {
      return reply.status(409).send({
        ok: false,
        duplicate: true,
        error: 'Cet élément est déjà dans le déroulé.',
      })
    }
    broadcastSession(context)
    return { ok: true, queue }
  })

  app.post('/api/queue/batch', async (request, reply) => {
    const { items } = queueBatchBody.parse(request.body ?? {})
    const current = sessionManager.getQueue()
    const fresh = []
    for (const item of items) {
      const target = { ...item, reference: item.ref }
      const resolved = resolveTarget(target)
      if (!resolved) return reply.status(404).send({ ok: false, error: missingTargetMessage(target) })
      const { reference } = resolved
      if (item.song || item.card || !isVerseInQueue(reference, current)) fresh.push({ ...item, reference })
    }
    const room = MAX_QUEUE_ITEMS - current.length
    if (fresh.length > room) {
      return reply.status(409).send({
        ok: false,
        error: `Pas assez de place dans le déroulé : ${fresh.length} écrans à ajouter, ${room} place${room > 1 ? 's' : ''} sur ${MAX_QUEUE_ITEMS}.`,
      })
    }
    const queue = sessionManager.addAllToQueue(fresh)
    broadcastSession(context)
    return { ok: true, queue }
  })

  app.delete('/api/queue/:id', async (request) => {
    const { id } = request.params as { id: string }
    const { played } = z.object({ played: z.coerce.boolean().default(false) }).parse(request.query)
    const queue = sessionManager.removeFromQueue(id, played)
    broadcastSession(context)
    return { ok: true, queue }
  })

  app.delete('/api/queue', async () => {
    const queue = sessionManager.clearQueue()
    broadcastSession(context)
    return { ok: true, queue }
  })

  app.patch('/api/queue/reorder', async (request, reply) => {
    const { ids } = queueReorderBody.parse(request.body ?? {})
    const current = sessionManager.getQueue()
    if (ids.length !== current.length) {
      return reply.status(400).send({ error: 'Ordre de file invalide.' })
    }
    const queue = sessionManager.reorderQueue(ids)
    broadcastSession(context)
    return { ok: true, queue }
  })

  app.post('/api/queue/next', async (request, reply) => {
    const { transition, stageIds } = nextBody.parse(request.body ?? {})
    const result = playNextInQueue(context, { transition, stageIds })
    if (result.error !== undefined) return reply.status(result.status).send({ ok: false, error: result.error })
    return { ok: true, states: result.states, state: result.states[0], queue: sessionManager.getQueue() }
  })

  app.get('/api/history', async () => ({ history: sessionManager.getHistory() }))

  app.delete('/api/history', async () => {
    const history = sessionManager.clearHistory()
    broadcastSession(context)
    return { ok: true, history }
  })

  app.get('/api/agendas', async () => ({ agendas: listAgendas() }))

  app.get('/api/agendas/:id', async (request, reply) => {
    const { id } = request.params as { id: string }
    const agenda = getAgenda(id)
    if (!agenda) {
      return reply.status(404).send({ error: 'Agenda introuvable.' })
    }
    const missingSongs = [...new Set(agenda.items.flatMap((item) => (item.song && !getSong(item.song.id) ? [item.song.id] : [])))]
    return { agenda, missingSongs, problems: findServiceProblems(agenda) }
  })

  app.get('/api/agendas/:id/export', async (request, reply) => {
    const { id } = request.params as { id: string }
    const agenda = getAgenda(id)
    if (!agenda) {
      return reply.status(404).send({ error: 'Agenda introuvable.' })
    }
    return bundleAgenda(agenda)
  })

  app.post('/api/agendas', async (request, reply) => {
    try {
      const body = saveAgendaBody.parse(request.body ?? {})
      const agenda = saveAgenda(body.name, body.items, body.description, body)
      return { ok: true, agenda, problems: findServiceProblems(agenda) }
    } catch (error) {
      if (error instanceof Error && error.name === 'AgendaNameExistsError') {
        return reply.status(409).send({ error: error.message })
      }
      if (error instanceof Error && error.name === 'AgendaNameRequiredError') {
        return reply.status(400).send({ error: error.message })
      }
      throw error
    }
  })

  app.put('/api/agendas/:id', async (request, reply) => {
    try {
      const { id } = request.params as { id: string }
      const body = updateAgendaBody.parse(request.body ?? {})
      const agenda = updateAgenda(id, body)
      if (!agenda) {
        return reply.status(404).send({ error: 'Agenda introuvable.' })
      }
      return { ok: true, agenda, problems: findServiceProblems(agenda) }
    } catch (error) {
      if (error instanceof Error && error.name === 'AgendaNameExistsError') {
        return reply.status(409).send({ error: error.message })
      }
      if (error instanceof Error && error.name === 'AgendaNameRequiredError') {
        return reply.status(400).send({ error: error.message })
      }
      throw error
    }
  })

  app.delete('/api/agendas/:id', async (request, reply) => {
    const { id } = request.params as { id: string }
    const deleted = deleteAgenda(id)
    if (!deleted) {
      return reply.status(404).send({ error: 'Agenda introuvable.' })
    }
    return { ok: true }
  })

  app.post('/api/agendas/import', async (request, reply) => {
    try {
      const agenda = importAgendaBundle(request.body ?? {})
      return { ok: true, agenda }
    } catch (error) {
      if (error instanceof Error && error.name === 'AgendaInvalidError') {
        return reply.status(400).send({ error: error.message })
      }
      throw error
    }
  })

  app.post('/api/agendas/:id/load', async (request, reply) => {
    const { id } = request.params as { id: string }
    const agenda = getAgenda(id)
    if (!agenda) {
      return reply.status(404).send({ error: 'Agenda introuvable.' })
    }
    const { queue, truncated } = sessionManager.replaceQueueFromAgenda(agenda)
    broadcastSession(context)
    return {
      ok: true,
      queue,
      truncated,
      message:
        truncated > 0
          ? `${truncated} élément(s) non chargé(s) — le déroulé est limité à ${MAX_QUEUE_ITEMS}.`
          : undefined,
    }
  })

  /** Reporte dans le service joué l'ordre, les ajouts et les retraits faits au Direct. */
  app.post('/api/session/service', async (_request, reply) => {
    const { service, played, queue } = sessionManager.getState()
    const agenda = service && getAgenda(service.id)
    if (!service || !agenda) {
      return reply.status(404).send({ error: 'Le service joué n’existe plus. Enregistrez le déroulé comme un nouveau service.' })
    }
    return { ok: true, agenda: updateAgenda(agenda.id, { items: mergeLiveOrder(agenda.items, [...played, ...queue], service.itemIds) }) }
  })

  app.post('/api/display', async (request, reply) => {
    const body = displayBody.parse(request.body ?? {})
    if (!body.ref && !body.song && !body.card) {
      return reply.status(400).send({ error: 'Référence requise.' })
    }

    const target = { ...body, reference: body.ref }
    const states = pushDisplay(context, target, body)

    if (!states) {
      return reply.status(404).send({ error: missingTargetMessage(target) })
    }

    return { ok: true, states, state: states[0] }
  })

  app.post('/api/clear', async (request) => {
    const { stageIds, toggle } = clearBody.parse(request.body ?? {})
    if (stageIds && stageIds.length > 0) {
      stageManager.setStageBlack(stageIds)
    } else {
      stageManager.clearStageOverrides()
      if (toggle) programManager.toggleBlack()
      else programManager.setBlack()
    }
    const states = broadcastLiveStages(
      programManager,
      stageManager,
      wsHub,
      'display:black',
      stageIds,
    )
    return { ok: true, states, state: states[0] }
  })

  app.post('/api/reset', async (request) => {
    const { stageIds } = stageIdsBody.parse(request.body ?? {})
    releaseTimer(context, stageIds?.length ? stageIds : undefined)
    stageManager.endWelcome()
    if (stageIds && stageIds.length > 0) {
      stageManager.setStageEmpty(stageIds)
    } else {
      stageManager.clearStageOverrides()
      programManager.clear()
      stageManager.holdOthers(undefined, programManager.getProgram())
    }
    const states = broadcastLiveStages(
      programManager,
      stageManager,
      wsHub,
      'display:clear',
      stageIds,
    )
    return { ok: true, states, state: states[0] }
  })

  app.post('/api/flip', async (request) => {
    const { stageIds } = stageIdsBody.parse(request.body ?? {})
    if (!stageIds || stageIds.length === 0) {
      if (programManager.flip().mode === 'empty') stageManager.holdOthers(undefined, programManager.getProgram())
      stageManager.clearStageOverrides()
    }
    const states = broadcastLiveStages(
      programManager,
      stageManager,
      wsHub,
      'display:flip',
      stageIds,
    )
    return { ok: true, states, state: states[0], program: programManager.getProgram() }
  })

  app.get('/api/ndi', async () => ({
    states: getNdiStates(),
    state: getNdiState(),
  }))

  app.post('/api/ndi', async (request) => {
    const { enabled } = ndiBody.parse(request.body ?? {})
    const states = setNdiEnabled(enabled)
    persistNdiEnabled(enabled)
    broadcastNdiStates(wsHub)
    return { ok: true, states, state: states[0] }
  })

  app.post('/api/ndi/runtime', async (request) => {
    const body = ndiRuntimeBody.parse(request.body ?? {})
    const stageId = body.stageIds?.[0] ?? 'main'
    const { state, broadcast } = setNdiRuntime(
      stageId,
      body.running,
      body.lastError ?? null,
      body.telemetry ?? undefined,
    )
    if (broadcast) {
      wsHub.broadcast({ type: 'ndi:stage:state', stageId, payload: state })
      wsHub.broadcast({ type: 'ndi:state', payload: state })
    }
    return { ok: true, state }
  })

  app.post('/api/ndi/info', async (request) => {
    const body = ndiInfoBody.parse(request.body ?? {})
    const states = setNdiDesktopInfo(body)
    broadcastNdiStates(wsHub)
    return { ok: true, states, state: states[0] }
  })

  app.get('/api/preferences', async () => ({ preferences: getAppPreferences() }))

  app.patch('/api/preferences', async (request) => {
    const body = preferencesBody.parse(request.body ?? {})
    const preferences = setAppPreferences(body)
    const states = refreshNdiPreferences()
    broadcastNdiStates(wsHub)
    return { ok: true, preferences, ndiState: states[0], ndiStates: states }
  })

  app.get('/api/runtime', async () => getRuntimeStageResponse(programManager, stageManager))
}
