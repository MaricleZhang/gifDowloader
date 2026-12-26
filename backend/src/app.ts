import { readFile } from 'node:fs/promises'
import Fastify, { type FastifyReply } from 'fastify'
import rateLimit from '@fastify/rate-limit'
import { ApiError, config } from './config.js'
import { fxEmbed, parsePostId, type Provider } from './provider.js'
import { MediaStore } from './store.js'
import { convertGif } from './transcode.js'

const invalidRange = (reply: FastifyReply, size: number) =>
  reply.code(416).header('Content-Range', `bytes */${size}`).send()

function preview(reply: FastifyReply, bytes: Buffer, range?: string) {
  const size = bytes.length
  reply.type('video/mp4').header('Accept-Ranges', 'bytes')
  if (!range) return reply.send(bytes)
  const match = /^bytes=(\d*)-(\d*)$/.exec(range)
  if (!match || !(match[1] || match[2])) return invalidRange(reply, size)
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1
  if (start > end) return invalidRange(reply, size)
  return reply.code(206).header('Content-Range', `bytes ${start}-${end}/${size}`).send(bytes.subarray(start, end + 1))
}

function disconnect(reply: FastifyReply) {
  const controller = new AbortController()
  reply.raw.once('close', () => controller.abort())
  return controller.signal
}

type Options = {
  provider?: Provider
  convert?: typeof convertGif
  limits?: Partial<typeof config>
}

export async function buildApp(options: Options = {}) {
  const settings = { ...config, ...options.limits }
  const provider = options.provider ?? fxEmbed
  const convert = options.convert ?? convertGif
  const app = Fastify({
    trustProxy: settings.trustProxy ? (_address, hop) => hop === 0 : false, bodyLimit: 4096, requestTimeout: 15000,
    connectionTimeout: 90000,
  })
  const store = new MediaStore(settings.ttl)
  const sweep = setInterval(() => store.sweep(), 30000).unref()
  app.addHook('onClose', async () => { clearInterval(sweep) })
  app.addHook('onRequest', async (_req, reply) => {
    reply.header('X-Content-Type-Options', 'nosniff').header('Cache-Control', 'private, no-store')
      .header('Cross-Origin-Resource-Policy', 'same-origin')
  })
  await app.register(rateLimit, {
    global: false, timeWindow: '1 minute',
    errorResponseBuilder: () => new ApiError(429, 'RATE_LIMIT'),
  })
  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof ApiError) return reply.code(err.status).send({ code: err.code })
    if (err instanceof Error && 'statusCode' in err && Number(err.statusCode) < 500) {
      return reply.code(Number(err.statusCode)).send({ code: 'INVALID_REQUEST' })
    }
    console.error('Unhandled request error:', err instanceof Error ? err.name : 'Unknown')
    return reply.code(500).send({ code: 'INTERNAL' })
  })
  app.get('/api/health', async () => ({ ok: true }))

  // Concurrent visitors can share a lookup, but receive separate short-lived media IDs.
  const resolving = new Map<string, ReturnType<Provider['resolve']>>()
  const resolveConfig = { config: { rateLimit: { max: settings.resolveLimit } } }
  app.post<{ Body: { url?: unknown } }>('/api/resolve', resolveConfig, async (req) => {
    const postId = parsePostId(req.body?.url)
    let pending = resolving.get(postId)
    if (!pending) {
      if (resolving.size >= 20) throw new ApiError(503, 'BUSY')
      pending = provider.resolve(postId, AbortSignal.timeout(22000))
        .finally(() => resolving.delete(postId))
      resolving.set(postId, pending)
    }
    return { postId, media: store.register(postId, await pending) }
  })

  // The site's original example follows the same preview and conversion path, without querying X.
  app.post('/api/example', resolveConfig, async () => ({
    postId: 'example',
    media: store.register('example', [{ url: 'example', width: 480, height: 270 }]),
  }))

  let active = 0
  let converting = 0
  for (const action of ['download', 'preview'] as const) {
    const max = action === 'download' ? settings.downloadLimit : 90
    app.get<{ Params: { id: string }; Querystring: { format?: string } }>(
      `/api/media/:id/${action}`, { config: { rateLimit: { max } } }, async (req, reply) => {
        const { id } = req.params
        const entry = store.get(id)
        const format = action === 'preview' ? 'mp4' : req.query.format
        if (format !== 'mp4' && format !== 'gif') throw new ApiError(400, 'INVALID_FORMAT')
        if (active >= settings.mediaRequests || (format === 'gif' && converting >= settings.conversions)) {
          throw new ApiError(503, 'BUSY')
        }
        const signal = disconnect(reply)
        active++
        reply.raw.once('close', () => { active-- })
        if (format === 'gif') converting++
        try {
          let source = entry.data
          if (!source) {
            source = entry.url === 'example'
              ? await readFile(new URL('../assets/example.mp4', import.meta.url))
              : await provider.mp4(entry.url, signal)
            store.cache(id, source)
          }
          if (action === 'preview') return preview(reply, source, req.headers.range)
          const data = format === 'gif' ? await convert(source, signal) : source
          return reply.type(format === 'gif' ? 'image/gif' : 'video/mp4')
            .header('Content-Disposition', `attachment; filename="${entry.filename}.${format}"`).send(data)
        } finally {
          if (format === 'gif') converting--
        }
      })
  }
  return app
}
