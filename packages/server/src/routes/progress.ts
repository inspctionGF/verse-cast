import type { FastifyReply, FastifyRequest } from 'fastify'
import type { ProgressStreamEvent, TaskProgress } from '@verse-cast/shared'

/** Le client demande le flux NDJSON d'avancement plutôt que la réponse JSON habituelle. */
export function wantsProgress(request: FastifyRequest): boolean {
  const query = request.query as { progress?: string } | undefined
  return query?.progress === '1'
}

function throttleProgress(emit: (progress: TaskProgress) => void): (progress: TaskProgress) => void {
  let lastAt = 0
  let lastFraction = -1
  let lastLabel = ''
  return (progress) => {
    const now = Date.now()
    const next = { ...progress, fraction: Math.min(1, Math.max(0, progress.fraction)) }
    const changedLabel = next.label !== lastLabel
    const reachedEnd = next.fraction >= 1
    if (!changedLabel && !reachedEnd && now - lastAt < 80 && Math.abs(next.fraction - lastFraction) < 0.01) return
    lastAt = now
    lastFraction = next.fraction
    lastLabel = next.label
    emit(next)
  }
}

/** Écrit l'avancement ligne par ligne, puis le résultat ou l'erreur, sans rien retenir en mémoire. */
export async function streamProgress<T>(
  reply: FastifyReply,
  task: (report: (progress: TaskProgress) => void) => Promise<T>,
): Promise<void> {
  reply.hijack()
  const raw = reply.raw
  raw.writeHead(200, {
    'content-type': 'application/x-ndjson; charset=utf-8',
    'cache-control': 'no-cache, no-transform',
    'x-accel-buffering': 'no',
  })
  const send = (event: ProgressStreamEvent<T>) => {
    if (raw.destroyed || raw.writableEnded) return
    try {
      raw.write(`${JSON.stringify(event)}\n`)
    } catch {
      // Le client a fermé : la sauvegarde ou l'import continue sans lui.
    }
  }
  const report = throttleProgress((progress) => send({ type: 'progress', progress }))
  try {
    const result = await task(report)
    send({ type: 'result', result })
  } catch (error) {
    send({ type: 'error', error: error instanceof Error ? error.message : 'Opération impossible.' })
  } finally {
    if (!raw.writableEnded) raw.end()
  }
}
