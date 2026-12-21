import 'server-only'

import crypto from 'node:crypto'
import { sql } from '@payloadcms/db-postgres'
import type { Payload, PayloadRequest } from 'payload'
import { commitTransaction, createLocalReq, initTransaction, killTransaction } from 'payload'

import type { Locale } from '@/i18n/config'
import type { Camp, Season } from '@/payload-types'

export type SignupWindow =
  | { state: 'none' }
  | { state: 'not_yet'; opens: string; season: Season }
  | { state: 'open'; season: Season }
  | { state: 'closed'; season: Season }

export async function getPublishedSeason(payload: Payload, locale: Locale) {
  const res = await payload.find({
    collection: 'seasons',
    where: { status: { equals: 'published' } },
    sort: '-year',
    limit: 1,
    locale,
  })
  return res.docs[0] ?? null
}

export function signupWindow(season: Season | null): SignupWindow {
  if (!season) return { state: 'none' }
  const now = Date.now()
  if (season.signupOpens && new Date(season.signupOpens).getTime() > now) {
    return { state: 'not_yet', opens: season.signupOpens, season }
  }
  if (season.signupCloses && new Date(season.signupCloses).getTime() < now) {
    return { state: 'closed', season }
  }
  return { state: 'open', season }
}

export type CampWithSpots = Camp & { taken: number; spotsLeft: number | null }

export async function campsWithSpots(
  payload: Payload,
  seasonId: number,
  locale: Locale,
): Promise<CampWithSpots[]> {
  const camps = await payload.find({
    collection: 'camps',
    where: { season: { equals: seasonId } },
    sort: 'startDate',
    locale,
    depth: 0,
    limit: 100,
  })
  return Promise.all(
    camps.docs.map(async (camp) => {
      const { totalDocs } = await payload.count({
        collection: 'registrations',
        where: { camp: { equals: camp.id }, status: { not_equals: 'cancelled' } },
        overrideAccess: true,
      })
      const spotsLeft = camp.capacity != null ? Math.max(camp.capacity - totalDocs, 0) : null
      return { ...camp, taken: totalDocs, spotsLeft }
    }),
  )
}

type Drizzle = { execute: (q: unknown) => Promise<unknown> }

/**
 * Runs `work` in one database transaction while holding a lock on the camp, so two sign-ups for the
 * same camp can't both count the last spot as free. Pass the `req` it gives you to every Payload
 * call inside. If anything fails, nothing is saved.
 */
export async function withCampLock<T>(payload: Payload, campId: number, work: (req: PayloadRequest) => Promise<T>): Promise<T> {
  const req = await createLocalReq({}, payload)
  await initTransaction(req)
  try {
    const db = payload.db as unknown as { sessions: Record<string, { db: Drizzle }> }
    const session = db.sessions[String(await req.transactionID)]
    await session.db.execute(sql`SELECT id FROM camps WHERE id = ${campId} FOR UPDATE`)
    const result = await work(req)
    await commitTransaction(req)
    return result
  } catch (err) {
    await killTransaction(req)
    throw err
  }
}

// No 0/O or 1/I/L, so codes are easy to read out and type into a bank's e-transfer message.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'

export function newTicketCode() {
  const bytes = crypto.randomBytes(6)
  let code = ''
  for (const b of bytes) code += ALPHABET[b % ALPHABET.length]
  return `CRFS-${code}`
}
