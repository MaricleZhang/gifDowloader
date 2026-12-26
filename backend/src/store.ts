import { randomUUID } from 'node:crypto'
import { ApiError } from './config.js'
import type { Animation } from './provider.js'

type Entry = { url: string; filename: string; expires: number; data?: Buffer }

export class MediaStore {
  private entries = new Map<string, Entry>()
  private bytes = 0

  constructor(private ttl: number, private budget = 32 * 1024 * 1024) {}

  register(postId: string, media: Animation[], now = Date.now()) {
    this.sweep(now)
    return media.map(({ url, width, height }, index) => {
      if (this.entries.size >= 2048) this.remove(this.entries.keys().next().value!)
      const id = randomUUID()
      this.entries.set(id, { url, filename: `x-${postId}-${index + 1}`, expires: now + this.ttl })
      return { id, width, height }
    })
  }

  get(id: string, now = Date.now()) {
    const entry = this.entries.get(id)
    if (!entry || entry.expires <= now) {
      this.remove(id)
      throw new ApiError(410, 'EXPIRED')
    }
    return entry
  }

  cache(id: string, data: Buffer) {
    const entry = this.entries.get(id)
    if (!entry || entry.data || data.length > this.budget) return
    for (const old of this.entries.values()) {
      if (this.bytes + data.length <= this.budget) break
      this.release(old)
    }
    this.bytes += data.length
    entry.data = data
  }

  sweep(now = Date.now()) {
    for (const [id, entry] of this.entries) if (entry.expires <= now) this.remove(id)
  }

  private release(entry: Entry) {
    this.bytes -= entry.data?.length ?? 0
    delete entry.data
  }

  private remove(id: string) {
    const entry = this.entries.get(id)
    if (entry) this.release(entry)
    this.entries.delete(id)
  }
}
