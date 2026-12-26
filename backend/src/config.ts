import { existsSync } from 'node:fs'

if (existsSync('.env')) process.loadEnvFile('.env')

function integer(name: string, fallback: number, max = 10000) {
  const value = Number(process.env[name] ?? fallback)
  if (!Number.isInteger(value) || value < 1 || value > max) {
    throw new Error(`${name} must be an integer between 1 and ${max}`)
  }
  return value
}

export const config = {
  host: process.env.HOST || '127.0.0.1',
  port: integer('PORT', 3000, 65535),
  trustProxy: process.env.TRUST_PROXY === '1',
  resolveLimit: integer('RESOLVE_PER_MINUTE', 20),
  downloadLimit: integer('DOWNLOADS_PER_MINUTE', 10),
  conversions: integer('MAX_CONVERSIONS', 2, 16),
  mediaRequests: integer('MAX_MEDIA_REQUESTS', 8, 64),
  ttl: integer('LINK_TTL_SECONDS', 600, 3600) * 1000,
}
export const maxSource = 16 * 1024 * 1024
export const maxGif = 32 * 1024 * 1024
export const maxSeconds = 30

export class ApiError extends Error {
  constructor(public readonly status: number, public readonly code: string) {
    super(code)
  }
}
