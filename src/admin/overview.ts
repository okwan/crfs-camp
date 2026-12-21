import type { Payload, Where } from 'payload'

import { hasRole } from '../access/roles'
import type { Locale } from '../i18n/config'
import type { Camp, Season, User } from '../payload-types'

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))

export type CampCard = {
  id: number
  name: string
  startDate: string
  endDate: string
  capacity: number | null
  /** Sign-ups that aren't cancelled. */
  signedUp: number
  paid: number
  waiting: number
}

export type Overview = {
  season: Pick<Season, 'id' | 'name' | 'status' | 'year'> | null
  camps: CampCard[]
  /** Sign-ups waiting for an e-transfer, across every camp (organizers only). */
  waitingTotal: number
  /** Paid sign-ups that were cancelled and not refunded yet (organizers only). */
  refundsDue: number
  /** Build-A-Star entries waiting for approval (organizers only). */
  starsToApprove: number
}

/**
 * The season organizers are working on: the newest published one, or else the newest draft
 * (while next summer is being set up). Archived seasons are over.
 */
export async function currentSeason(payload: Payload, locale: Locale = 'en') {
  for (const status of ['published', 'draft'] as const) {
    const res = await payload.find({
      collection: 'seasons',
      where: { status: { equals: status } },
      sort: '-year',
      limit: 1,
      depth: 0,
      locale,
      overrideAccess: true,
    })
    if (res.docs[0]) return res.docs[0]
  }
  return null
}

/** Cancelled after paying, and the refund isn't marked as sent. */
export const REFUND_DUE: Where = {
  and: [{ status: { equals: 'cancelled' } }, { paidAt: { exists: true } }, { refundedAt: { exists: false } }],
}

/** What the CMS home page shows: this season's camps with their numbers, and what needs doing. */
export async function adminOverview(payload: Payload, user: User, locale: Locale = 'en'): Promise<Overview> {
  const organizer = hasRole(user, 'organizer')
  const season = await currentSeason(payload, locale)

  let camps: Camp[] = []
  if (season) {
    const where: Where = organizer
      ? { season: { equals: season.id } }
      : { and: [{ season: { equals: season.id } }, { leaders: { contains: user.id } }] }
    camps = (
      await payload.find({ collection: 'camps', where, sort: 'startDate', pagination: false, depth: 0, locale, overrideAccess: true })
    ).docs
  }

  const counts = new Map<number, { paid: number; waiting: number }>()
  if (camps.length) {
    const regs = await payload.find({
      collection: 'registrations',
      where: { and: [{ camp: { in: camps.map((c) => c.id) } }, { status: { not_equals: 'cancelled' } }] },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { camp: true, status: true },
    })
    for (const r of regs.docs) {
      const c = counts.get(idOf(r.camp)) ?? { paid: 0, waiting: 0 }
      if (r.status === 'paid') c.paid++
      else c.waiting++
      counts.set(idOf(r.camp), c)
    }
  }

  const count = async (collection: 'registrations' | 'stars', where: Where) =>
    organizer ? (await payload.count({ collection, where, overrideAccess: true })).totalDocs : 0
  const [waitingTotal, refundsDue, starsToApprove] = await Promise.all([
    count('registrations', { status: { equals: 'awaiting_payment' } }),
    count('registrations', REFUND_DUE),
    count('stars', { status: { equals: 'submitted' } }),
  ])

  return {
    season: season ? { id: season.id, name: season.name, status: season.status, year: season.year } : null,
    camps: camps.map((c) => {
      const n = counts.get(c.id) ?? { paid: 0, waiting: 0 }
      return {
        id: c.id,
        name: c.name,
        startDate: c.startDate,
        endDate: c.endDate,
        capacity: c.capacity ?? null,
        signedUp: n.paid + n.waiting,
        paid: n.paid,
        waiting: n.waiting,
      }
    }),
    waitingTotal,
    refundsDue,
    starsToApprove,
  }
}

/** How full a camp is, 0–100, for the bar on its card. No limit counts as empty. */
export const fullness = (card: Pick<CampCard, 'signedUp' | 'capacity'>) =>
  card.capacity ? Math.min(100, Math.round((card.signedUp / card.capacity) * 100)) : 0
