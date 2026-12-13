import crypto from 'node:crypto'
import type { Payload } from 'payload'

/** At most this many sign-in or password emails per address on the internet... */
export const EMAIL_LIMIT = 10
/** ...in this many minutes. Stops someone using up the site's daily email allowance. */
export const EMAIL_WINDOW_MS = 15 * 60 * 1000

const LOOPBACK = /^(127\.|::1$|::ffff:127\.)/

type Entry = { start: number; count: number }

/** The visitor's IP address as the host reports it (Vercel sets x-real-ip and overwrites x-forwarded-for). */
export function clientIp(headers: Headers): string | null {
  const ip = headers.get('x-real-ip') || headers.get('x-forwarded-for')?.split(',')[0]
  return ip?.trim() || null
}

/**
 * Counts one email request from this IP address and says whether to allow it. Counts are kept in
 * the database (Payload's key-value store), so they hold across serverless instances. Addresses
 * are stored hashed. Without a known address, or from this computer itself (a local run), nothing is limited.
 */
export async function allowEmailRequest(payload: Payload, headers: Headers, now = Date.now()): Promise<boolean> {
  const ip = clientIp(headers)
  // Next.js fills in the loopback address for local runs (and the browser tests): never limited.
  if (!ip || LOOPBACK.test(ip)) return true
  const key = `email-ip:${crypto.createHash('sha256').update(`${payload.secret}:${ip}`).digest('hex').slice(0, 32)}`
  const entry = await payload.kv.get<Entry>(key)
  if (!entry || now - entry.start > EMAIL_WINDOW_MS) {
    await payload.kv.set(key, { start: now, count: 1 })
    return true
  }
  if (entry.count >= EMAIL_LIMIT) return false
  await payload.kv.set(key, { start: entry.start, count: entry.count + 1 })
  return true
}
