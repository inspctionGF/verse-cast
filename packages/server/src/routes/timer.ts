import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { MAX_TIMER_MINUTES, type TimerState } from '@verse-cast/shared'
import type { DisplayContext } from '../display/push.js'
import { broadcastLiveStages } from '../stage/broadcast.js'
import { timerSettingsSchema, type TimerManager } from '../timer/manager.js'

const label = z.string().trim().max(80).default('')

const timerAction = z.discriminatedUnion('type', [
  z.object({ type: z.literal('start'), label, minutes: z.number().positive().max(MAX_TIMER_MINUTES) }),
  z.object({ type: z.literal('start-until'), label, time: z.string() }),
  z.object({ type: z.literal('start-up'), label }),
  z.object({ type: z.literal('flash') }),
  z.object({ type: z.literal('start-step'), stepId: z.string() }),
  z.object({ type: z.literal('next-step') }),
  z.object({ type: z.literal('pause') }),
  z.object({ type: z.literal('resume') }),
  z.object({ type: z.literal('adjust'), minutes: z.number().min(-MAX_TIMER_MINUTES).max(MAX_TIMER_MINUTES) }),
  z.object({ type: z.literal('stop') }),
])

export function publishTimer(context: DisplayContext, state: TimerState) {
  context.wsHub.broadcast({ type: 'timer:sync', payload: state })
  broadcastLiveStages(context.programManager, context.stageManager, context.wsHub)
  return { ok: true, timer: state }
}

export function registerTimerRoutes(app: FastifyInstance, timer: TimerManager, context: DisplayContext): void {
  const publish = (state: TimerState) => publishTimer(context, state)

  timer.onAutoAdvance = publish
  app.addHook('onClose', async () => timer.dispose())

  app.get('/api/timer', async () => ({ timer: timer.getState() }))

  app.patch('/api/timer', async (request, reply) => {
    const patch = timerSettingsSchema.partial().safeParse(request.body ?? {})
    if (!patch.success) return reply.status(400).send({ error: 'Réglage du minuteur invalide.' })
    return publish(timer.updateSettings(patch.data))
  })

  app.post('/api/timer', async (request, reply) => {
    const action = timerAction.safeParse(request.body ?? {})
    if (!action.success) return reply.status(400).send({ error: 'Durée ou heure invalide.' })
    const state = timer.apply(action.data)
    if (!state) return reply.status(409).send({ error: 'Action impossible : vérifiez l’heure ou l’étape choisie.' })
    return publish(state)
  })
}
