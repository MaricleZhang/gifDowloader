import { EnvHttpProxyAgent, request, type Dispatcher } from 'undici'
import { setTimeout as pause } from 'node:timers/promises'
import { ApiError, maxSource } from './config.js'

export type Animation = { url: string; width?: number; height?: number }
export interface Provider {
  resolve(id: string, signal: AbortSignal): Promise<Animation[]>
  mp4(url: string, signal: AbortSignal): Promise<Buffer>
}

export function parsePostId(input: unknown): string {
  const invalid = new ApiError(400, 'INVALID_URL')
  if (typeof input !== 'string' || input.length > 2048) throw invalid
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    throw invalid
  }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port ||
      !/^(?:(?:www|mobile|m)\.)?(?:x|twitter)\.com$/.test(url.hostname)) throw invalid
  const match = /^\/(?:[a-zA-Z0-9_]{1,15}|i\/web)\/status\/([1-9]\d{0,19})(?:\/(?:video|photo)\/[1-4])?\/?$/.exec(url.pathname)
  if (!match?.[1]) throw invalid
  return match[1]
}

export function mediaUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 2048) return
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' && url.host === 'video.twimg.com' &&
        !url.username && !url.password &&
        /^\/(?:tweet_video|ext_tw_video|amplify_video)\/[a-zA-Z0-9_/-]+\.mp4$/.test(url.pathname)) {
      return url.href
    }
  } catch {
    return
  }
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {}
}

function upstreamError(code: number): never {
  if (code === 429) throw new ApiError(503, 'PROVIDER_BUSY')
  if ([401, 403, 404, 410].includes(code)) throw new ApiError(404, 'UNAVAILABLE')
  throw new ApiError(502, 'UPSTREAM')
}

export function parseStatus(data: unknown, id: string): Animation[] {
  const result = object(data)
  if (result.code !== 200) upstreamError(Number(result.code))
  const post = object(result.status)
  if (post.unavailable || post.type === 'unavailable' || object(post.author).protected) {
    throw new ApiError(404, 'UNAVAILABLE')
  }
  if (post.id !== id) throw new ApiError(502, 'UPSTREAM')
  const media = object(post.media)
  const candidates = media.videos ?? media.all ?? []
  if (!Array.isArray(candidates)) throw new ApiError(502, 'UPSTREAM')
  const gifs = candidates.map(object).filter(item => item.type === 'gif' || item.type === 'animated_gif')
  if (!gifs.length) throw new ApiError(422, 'NO_GIF')
  const animations: Animation[] = []
  for (const item of gifs.slice(0, 4)) {
    const url = mediaUrl(item.url) ?? (Array.isArray(item.formats)
      ? item.formats.map(f => mediaUrl(object(f).url)).find(Boolean) : undefined)
    if (!url || animations.some(m => m.url === url)) continue
    const { width, height } = item
    animations.push({
      url,
      width: typeof width === 'number' ? width : undefined,
      height: typeof height === 'number' ? height : undefined,
    })
  }
  if (!animations.length) throw new ApiError(502, 'UPSTREAM')
  return animations
}

const defaultDispatcher = new EnvHttpProxyAgent({ connectTimeout: 8000, connections: 12 })

export async function retryTransient<T>(load: () => Promise<T>, signal: AbortSignal): Promise<T> {
  try {
    return await load()
  } catch (error) {
    if (!(error instanceof ApiError) || !['UPSTREAM', 'TIMEOUT'].includes(error.code)) throw error
    await pause(300, undefined, { signal })
    return load()
  }
}

export async function fetchBytes(url: string, limit: number, signal: AbortSignal, media = false, dispatcher: Dispatcher = defaultDispatcher) {
  const timeout = AbortSignal.timeout(media ? 15000 : 10000)
  try {
    // undici.request does not follow redirects. Never forward visitor headers.
    const { body, headers, statusCode } = await request(url, {
      dispatcher, signal: AbortSignal.any([signal, timeout]),
      headers: { 'user-agent': 'GifDrop/1.0', accept: media ? 'video/mp4' : 'application/json' },
    })
    try {
      if (statusCode !== 200) upstreamError(statusCode)
      if (Number(headers['content-length']) > limit) throw new ApiError(413, 'TOO_LARGE')
      const chunks: Buffer[] = []
      let length = 0
      for await (const chunk of body) {
        length += chunk.length
        if (length > limit) throw new ApiError(413, 'TOO_LARGE')
        chunks.push(chunk)
      }
      return Buffer.concat(chunks, length)
    } finally {
      // An unread undici body emits an async AbortError on destroy(). Drain
      // small error responses and let dump() handle cancellation of large ones.
      if (!body.readableEnded) await body.dump({ limit: 64 * 1024 })
    }
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (timeout.aborted) throw new ApiError(504, 'TIMEOUT')
    throw new ApiError(502, 'UPSTREAM')
  }
}

export const fxEmbed: Provider = {
  async resolve(id, signal) {
    const bytes = await retryTransient(() =>
      fetchBytes(`https://api.fxtwitter.com/2/status/${id}`, 2 * 1024 * 1024, signal), signal)
    let data: unknown
    try { data = JSON.parse(bytes.toString('utf8')) }
    catch { throw new ApiError(502, 'UPSTREAM') }
    return parseStatus(data, id)
  },
  async mp4(url, signal) {
    const target = mediaUrl(url)
    if (!target) throw new ApiError(502, 'UPSTREAM')
    const bytes = await retryTransient(() => fetchBytes(target, maxSource, signal, true), signal)
    if (bytes.toString('ascii', 4, 8) !== 'ftyp') throw new ApiError(502, 'UPSTREAM')
    return bytes
  },
}
