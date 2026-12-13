import type { Contest } from '../payload-types'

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

export type VoteError = 'closed' | 'limit' | 'own' | 'invalid'

/**
 * The voting rules, without the database: what a tap on a star's vote button does.
 * - only while the contest is in its voting phase,
 * - only approved stars in this contest,
 * - never your own family's star,
 * - one vote per star (a second tap takes it back), and at most `limit` votes per account.
 */
export function voteDecision(input: {
  phase: ContestPhase
  contestId: number
  star: { id: number; status?: string | null; contestId: number | null; ownerId: number | null } | null
  userId: number
  mine: number[]
  limit: number
}): { action: 'add' | 'remove'; left: number } | { error: VoteError } {
  const { phase, contestId, star, userId, mine, limit } = input
  if (phase !== 'voting') return { error: 'closed' }
  if (!star || star.status !== 'approved' || star.contestId !== contestId) return { error: 'invalid' }
  if (star.ownerId === userId) return { error: 'own' }
  if (mine.includes(star.id)) return { action: 'remove', left: limit - mine.length + 1 }
  if (mine.length >= limit) return { error: 'limit' }
  return { action: 'add', left: Math.max(0, limit - mine.length - 1) }
}
