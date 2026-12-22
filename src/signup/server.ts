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
  req?: PayloadRequest,
): Promise<CampWithSpots[]> {
  const camps = await payload.find({
    collection: 'camps',
    where: { season: { equals: seasonId } },
    sort: 'startDate',
    locale,
    depth: 0,
    limit: 100,
    req,
  })
  return Promise.all(
    camps.docs.map(async (camp) => {
      const { totalDocs } = await payload.count({
        collection: 'registrations',
        where: { camp: { equals: camp.id }, status: { not_equals: 'cancelled' } },
        overrideAccess: true,
        req,
      })
      const spotsLeft = camp.capacity != null ? Math.max(camp.capacity - totalDocs, 0) : null
      return { ...camp, taken: totalDocs, spotsLeft }
    }),
  )
}

/** A family's saved children, each with the camps they already have a ticket for. */
export async function childrenOf(payload: Payload, guardianId: number, req?: PayloadRequest) {
  const mine = { guardian: { equals: guardianId } }
  const kids = await payload.find({ collection: 'campers', where: mine, sort: 'firstName', depth: 0, pagination: false, overrideAccess: true, req })
  const regs = await payload.find({
    collection: 'registrations',
    where: { and: [{ camper: { in: kids.docs.map((k) => k.id) } }, { status: { not_equals: 'cancelled' } }] },
    depth: 0,
    pagination: false,
    overrideAccess: true,
    select: { camper: true, camp: true },
    req,
  })
  return kids.docs.map((k) => ({ ...k, signedUpFor: regs.docs.filter((r) => r.camper === k.id).map((r) => r.camp as number) }))
}

type Drizzle = { execute: (q: unknown) => Promise<unknown> }

/**
 * Runs `work` in one database transaction while holding a lock on the camps, so two sign-ups for the
 * same camp can't both count the last spot as free. The camps are locked in id order, so families
 * who want the same weeks wait for each other instead of getting stuck. Pass the `req` it gives you to every Payload
 * call inside. If anything fails, nothing is saved.
 */
export async function withCampLock<T>(payload: Payload, campIds: number[], work: (req: PayloadRequest) => Promise<T>): Promise<T> {
  const req = await createLocalReq({}, payload)
  await initTransaction(req)
  try {
    const db = payload.db as unknown as { sessions: Record<string, { db: Drizzle }> }
    const session = db.sessions[String(await req.transactionID)]
    await session.db.execute(sql`SELECT id FROM camps WHERE id IN (${sql.join(campIds.map((id) => sql`${id}`), sql`, `)}) ORDER BY id FOR UPDATE`)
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

export function newTicketCode(prefix: 'CRFS' | 'PAY' = 'CRFS') {
  const bytes = crypto.randomBytes(6)
  let code = ''
  for (const b of bytes) code += ALPHABET[b % ALPHABET.length]
  return `${prefix}-${code}`
}

/** A code no other sign-up has: a ticket's own, or the shared reference of sign-ups paid together. */
export async function freeCode(payload: Payload, kind: 'ticketCode' | 'orderCode', req: PayloadRequest) {
  for (;;) {
    const code = newTicketCode(kind === 'orderCode' ? 'PAY' : 'CRFS')
    const { totalDocs } = await payload.count({ collection: 'registrations', where: { [kind]: { equals: code } }, overrideAccess: true, req })
    if (totalDocs === 0) return code
  }
}
