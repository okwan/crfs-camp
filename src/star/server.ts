import 'server-only'

import type { Payload } from 'payload'

import type { Contest } from '@/payload-types'

/** The newest contest whose entries have opened (or, before any opens, the next one coming). */
export async function getCurrentContest(payload: Payload, locale: 'en' | 'zh'): Promise<Contest | null> {
  const now = new Date().toISOString()
  const started = await payload.find({
    collection: 'contests',
    where: { entriesOpen: { less_than_equal: now } },
    sort: '-entriesOpen',
    limit: 1,
    locale,
    depth: 0,
  })
  if (started.docs[0]) return started.docs[0]
  const upcoming = await payload.find({ collection: 'contests', sort: 'entriesOpen', limit: 1, locale, depth: 0 })
  return upcoming.docs[0] ?? null
}

export type ContestPhase = 'none' | 'soon' | 'entries' | 'judging' | 'voting' | 'results'

export function contestPhase(c: Contest | null, now = Date.now()): ContestPhase {
  if (!c) return 'none'
  const t = (d?: string | null) => (d ? new Date(d).getTime() : null)
  const open = t(c.entriesOpen)!
  const close = t(c.entriesClose)!
  const vOpen = t(c.votingOpens)
  const vClose = t(c.votingCloses)
  if (now < open) return 'soon'
  if (now <= close) return 'entries'
  if (vOpen && vClose) {
    if (now < vOpen) return 'judging'
    if (now <= vClose) return 'voting'
  }
  return 'results'
}

/** Stories this account has already generated in this contest. */
export async function generationsUsed(payload: Payload, userId: number, contestId: number) {
  const stars = await payload.find({
    collection: 'stars',
    where: { and: [{ guardian: { equals: userId } }, { contest: { equals: contestId } }] },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { generations: true },
  })
  return stars.docs.reduce((n, s) => n + (s.generations ?? 0), 0)
}

/** The star ids this account has voted for in this contest. */
export async function myVotes(payload: Payload, userId: number, contestId: number): Promise<number[]> {
  const votes = await payload.find({
    collection: 'votes',
    where: { and: [{ voter: { equals: userId } }, { contest: { equals: contestId } }] },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { star: true },
  })
  return votes.docs.map((v) => (typeof v.star === 'object' ? v.star.id : v.star))
}
