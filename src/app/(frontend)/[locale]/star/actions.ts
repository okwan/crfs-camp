'use server'

import { revalidatePath } from 'next/cache'
import { getPayload } from 'payload'

import { getCurrentUser } from '@/auth/currentUser'
import config from '@/payload.config'
import { writeStory } from '@/star/generate'
import { validChoices, type StarChoices } from '@/star/options'
import { contestPhase, generationsUsed, getCurrentContest, myVotes } from '@/star/server'
import { voteDecision } from '@/star/voting'

export type GenerateResult =
  | {
      ok: true
      id: number
      starName: string
      catchphrase: string
      bioEn: string
      bioZh: string
      remaining: number
    }
  | { ok: false; error: 'auth' | 'closed' | 'limit' | 'invalid' }

/** Writes (or rewrites) a star's name and story from the child's picks. Uses one generation. */
export async function generateStar(input: { choices: Partial<StarChoices>; starId?: number | null }): Promise<GenerateResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: 'auth' }
  const choices = validChoices(input.choices)
  if (!choices) return { ok: false, error: 'invalid' }

  const payload = await getPayload({ config: await config })
  const contest = await getCurrentContest(payload, 'en')
  if (!contest || contestPhase(contest) !== 'entries') return { ok: false, error: 'closed' }

  const limit = contest.generationsPerAccount ?? 10
  const used = await generationsUsed(payload, user.id, contest.id)
  if (used >= limit) return { ok: false, error: 'limit' }

  let existing = null
  if (input.starId) {
    const found = await payload
      .findByID({ collection: 'stars', id: input.starId, depth: 0, overrideAccess: true })
      .catch(() => null)
    const owner = found && (typeof found.guardian === 'object' ? found.guardian.id : found.guardian)
    if (found && owner === user.id && found.status !== 'approved') existing = found
  }

  const story = await writeStory(choices, contest.theme, used)
  const data = {
    contest: contest.id,
    guardian: user.id,
    creatorName: choices.creatorName,
    choices,
    starName: story.starName,
    catchphrase: story.catchphrase,
    bioEn: story.bioEn,
    bioZh: story.bioZh,
    writtenBy: story.writtenBy,
    generations: (existing?.generations ?? 0) + 1,
    // A changed story needs a fresh look from the parent and an organizer.
    status: 'draft' as const,
    parentConsentAt: null,
  }
  const saved = existing
    ? await payload.update({ collection: 'stars', id: existing.id, data, overrideAccess: true })
    : await payload.create({ collection: 'stars', data, overrideAccess: true })

  return {
    ok: true,
    id: saved.id,
    starName: saved.starName,
    catchphrase: saved.catchphrase ?? '',
    bioEn: saved.bioEn ?? '',
    bioZh: saved.bioZh ?? '',
    remaining: Math.max(0, limit - used - 1),
  }
}

/** The parent enters the star in the contest. An organizer approves it before anyone else sees it. */
export async function submitStar(input: { starId: number; consent: boolean }): Promise<{ ok: boolean }> {
  const user = await getCurrentUser()
  if (!user || input.consent !== true) return { ok: false }
  const payload = await getPayload({ config: await config })
  const star = await payload
    .findByID({ collection: 'stars', id: input.starId, depth: 0, overrideAccess: true })
    .catch(() => null)
  const owner = star && (typeof star.guardian === 'object' ? star.guardian.id : star.guardian)
  if (!star || owner !== user.id || star.status !== 'draft') return { ok: false }
  await payload.update({
    collection: 'stars',
    id: star.id,
    data: { status: 'submitted', parentConsentAt: new Date().toISOString() },
    overrideAccess: true,
  })
  revalidatePath('/[locale]/star', 'page')
  return { ok: true }
}

export type VoteResult =
  | { ok: true; voted: boolean; left: number }
  | { ok: false; error: 'auth' | 'closed' | 'limit' | 'own' | 'invalid' }

/** Casts or takes back this account's vote for a star. One vote per star, a few per contest. */
export async function toggleVote(input: { starId: number }): Promise<VoteResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: 'auth' }
  const payload = await getPayload({ config: await config })
  const contest = await getCurrentContest(payload, 'en')
  if (!contest || contestPhase(contest) !== 'voting') return { ok: false, error: 'closed' }

  const star = await payload
    .findByID({ collection: 'stars', id: Number(input.starId), depth: 0, overrideAccess: true })
    .catch(() => null)
  const idOf = (v: number | { id: number } | null | undefined) => (v && typeof v === 'object' ? v.id : (v ?? null))
  const mine = await myVotes(payload, user.id, contest.id)
  const decision = voteDecision({
    phase: 'voting',
    contestId: contest.id,
    star: star && { id: star.id, status: star.status, contestId: idOf(star.contest), ownerId: idOf(star.guardian) },
    userId: user.id,
    mine,
    limit: contest.votesPerAccount ?? 3,
  })
  if ('error' in decision) return { ok: false, error: decision.error }

  if (decision.action === 'remove') {
    await payload.delete({
      collection: 'votes',
      where: { and: [{ voter: { equals: user.id } }, { star: { equals: star!.id } }] },
      overrideAccess: true,
    })
    revalidatePath('/[locale]/star', 'page')
    return { ok: true, voted: false, left: decision.left }
  }

  try {
    await payload.create({
      collection: 'votes',
      data: { contest: contest.id, star: star!.id, voter: user.id },
      overrideAccess: true,
    })
  } catch {
    // The unique index caught a double tap: the vote is already in.
  }
  revalidatePath('/[locale]/star', 'page')
  return { ok: true, voted: true, left: decision.left }
}
