import { pipeline, type Readable } from 'node:stream'
import { promisify } from 'node:util'
import { createGzip, gzip } from 'node:zlib'
import type { FastifyInstance } from 'fastify'

const compress = promisify(gzip)
const COMPRESSIBLE = /^(text\/|application\/(json|javascript)|image\/svg)/
const MIN_BYTES = 1024

const isStream = (payload: unknown): payload is Readable => typeof (payload as Readable | null)?.pipe === 'function'

/** Textes compressés pour les téléphones en Wi-Fi ; les images et les vidéos le sont déjà. */
export function registerCompression(app: FastifyInstance): void {
  app.addHook('onSend', async (request, reply, payload) => {
    if (request.method === 'HEAD' || reply.statusCode !== 200 || reply.hasHeader('content-encoding')) return payload
    if (!COMPRESSIBLE.test(String(reply.getHeader('content-type') ?? ''))) return payload
    reply.header('vary', 'accept-encoding')
    if (!/\bgzip\b/.test(String(request.headers['accept-encoding'] ?? ''))) return payload

    if (isStream(payload)) {
      reply.header('content-encoding', 'gzip').removeHeader('content-length').removeHeader('accept-ranges')
      return pipeline(payload, createGzip(), () => undefined)
    }
    if ((typeof payload !== 'string' && !Buffer.isBuffer(payload)) || Buffer.byteLength(payload) < MIN_BYTES) return payload
    const body = await compress(payload)
    reply.header('content-encoding', 'gzip').header('content-length', body.length)
    return body
  })
}
