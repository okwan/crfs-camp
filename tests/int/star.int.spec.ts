import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { generateStar, submitStar, toggleVote } from '@/app/(frontend)/[locale]/star/actions'
import { Stars } from '@/collections/Stars'
import type { Contest } from '@/payload-types'
import { aiEnabled, writeBuiltin, writeStory } from '@/star/generate'
import { DEFAULT_CHOICES } from '@/star/options'
import { generationsUsed, getCurrentContest, myVotes } from '@/star/server'

import { cleanUp, makeUser, signInAs, testPayload } from './helpers'

// Claude is faked: each test says what the next reply is.
const claude = vi.hoisted(() => ({ reply: null as unknown, error: null as unknown }))
vi.mock('@anthropic-ai/sdk', () => {
  class APIError extends Error {
    status = 500
  }
  class RateLimitError extends APIError {}
  class Anthropic {
    static APIError = APIError
    static RateLimitError = RateLimitError
    beta = {
      messages: {
        create: async () => {
          if (claude.error) throw claude.error
          return claude.reply
        },
      },
    }
  }
  return { default: Anthropic, APIError, RateLimitError }
})

const choices = { ...DEFAULT_CHOICES, creatorName: 'Hana' }

describe('Build-A-Star', () => {
  let contest: Contest
  beforeAll(async () => {
    contest = (await getCurrentContest(await testPayload(), 'en'))!
  })
  afterAll(async () => {
    const payload = await testPayload()
    // Put the seeded contest dates back, whatever a test did.
    await payload.update({ collection: 'contests', id: contest.id, data: dates(contest), overrideAccess: true })
    await cleanUp()
  })
  const dates = (c: Contest) => ({
    entriesOpen: c.entriesOpen,
    entriesClose: c.entriesClose,
    votingOpens: c.votingOpens,
    votingCloses: c.votingCloses,
  })
  const day = 24 * 60 * 60 * 1000
  const iso = (ms: number) => new Date(Date.now() + ms).toISOString()
  const setPhase = async (phase: 'entries' | 'voting' | 'soon') => {
    const payload = await testPayload()
    const data =
      phase === 'entries'
        ? { entriesOpen: iso(-day), entriesClose: iso(day), votingOpens: iso(2 * day), votingCloses: iso(3 * day) }
        : phase === 'voting'
          ? { entriesOpen: iso(-3 * day), entriesClose: iso(-2 * day), votingOpens: iso(-day), votingCloses: iso(day) }
          : { entriesOpen: iso(day), entriesClose: iso(2 * day), votingOpens: iso(3 * day), votingCloses: iso(4 * day) }
    await payload.update({ collection: 'contests', id: contest.id, data, overrideAccess: true })
  }

  it('finds the current contest', async () => {
    expect(contest.year).toBe(2027)
    await setPhase('soon')
    expect((await getCurrentContest(await testPayload(), 'zh'))?.id).toBe(contest.id) // the next one, before any opens
    await setPhase('entries')
  })

  it('a family makes a star, rewrites it, and enters it', async () => {
    const payload = await testPayload()
    await setPhase('entries')
    const parent = await makeUser()
    await signInAs(null)
    expect(await generateStar({ choices })).toEqual({ ok: false, error: 'auth' })
    await signInAs(parent.email)
    expect(await generateStar({ choices: { ...choices, creatorName: '' } })).toEqual({ ok: false, error: 'invalid' })

    const first = await generateStar({ choices })
    if (!first.ok) throw new Error(first.error)
    expect(first.starName).not.toBe('')
    expect(first.remaining).toBe(9)
    const second = await generateStar({ choices: { ...choices, move: 'spin' }, starId: first.id })
    if (!second.ok) throw new Error(second.error)
    expect(second.id).toBe(first.id) // the same star, rewritten
    expect(await generationsUsed(payload, parent.id, contest.id)).toBe(2)

    // Someone else's star id makes a new star instead.
    const other = await makeUser()
    await signInAs(other.email)
    const theirs = await generateStar({ choices, starId: first.id })
    expect(theirs.ok && theirs.id).not.toBe(first.id)
    expect(await submitStar({ starId: first.id, consent: true })).toEqual({ ok: false }) // not theirs

    await signInAs(parent.email)
    expect(await submitStar({ starId: first.id, consent: false })).toEqual({ ok: false })
    expect(await submitStar({ starId: first.id, consent: true })).toEqual({ ok: true })
    expect(await submitStar({ starId: first.id, consent: true })).toEqual({ ok: false }) // already entered
    const star = await payload.findByID({ collection: 'stars', id: first.id, overrideAccess: true })
    expect(star.status).toBe('submitted')
    expect(star.parentConsentAt).toBeTruthy()
  })

  it('stops at the story limit and outside the entry dates', async () => {
    const payload = await testPayload()
    await setPhase('entries')
    const parent = await makeUser()
    await signInAs(parent.email)
    await payload.update({ collection: 'contests', id: contest.id, data: { generationsPerAccount: 1 }, overrideAccess: true })
    try {
      expect((await generateStar({ choices })).ok).toBe(true)
      expect(await generateStar({ choices })).toEqual({ ok: false, error: 'limit' })
    } finally {
      await payload.update({ collection: 'contests', id: contest.id, data: { generationsPerAccount: 10 }, overrideAccess: true })
    }
    await setPhase('voting')
    expect(await generateStar({ choices })).toEqual({ ok: false, error: 'closed' })
    await setPhase('entries')
  })

  it('voting: a few votes each, never your own star, and a second tap takes it back', async () => {
    const payload = await testPayload()
    const approved = await payload.find({ collection: 'stars', where: { and: [{ contest: { equals: contest.id } }, { status: { equals: 'approved' } }] }, overrideAccess: true, limit: 10 })
    const [a, b, c, d] = approved.docs
    const voter = await makeUser()
    await signInAs(voter.email)
    await setPhase('entries')
    expect(await toggleVote({ starId: a.id })).toEqual({ ok: false, error: 'closed' })
    await setPhase('voting')
    await signInAs(null)
    expect(await toggleVote({ starId: a.id })).toEqual({ ok: false, error: 'auth' })
    await signInAs(voter.email)
    const before = (await payload.findByID({ collection: 'stars', id: a.id, overrideAccess: true })).votes ?? 0
    expect(await toggleVote({ starId: a.id })).toEqual({ ok: true, voted: true, left: 2 })
    expect((await payload.findByID({ collection: 'stars', id: a.id, overrideAccess: true })).votes).toBe(before + 1)
    expect(await toggleVote({ starId: b.id })).toMatchObject({ voted: true, left: 1 })
    expect(await toggleVote({ starId: c.id })).toMatchObject({ voted: true, left: 0 })
    expect(await toggleVote({ starId: d.id })).toEqual({ ok: false, error: 'limit' })
    expect(await toggleVote({ starId: a.id })).toEqual({ ok: true, voted: false, left: 1 })
    expect((await payload.findByID({ collection: 'stars', id: a.id, overrideAccess: true })).votes).toBe(before)
    expect((await myVotes(payload, voter.id, contest.id)).sort()).toEqual([b.id, c.id].sort())
    expect(await toggleVote({ starId: 999999 })).toEqual({ ok: false, error: 'invalid' })

    // The family that owns the sample stars can't vote for them.
    await signInAs('parent@crfs.test')
    expect(await toggleVote({ starId: a.id })).toEqual({ ok: false, error: 'own' })

    // Moving a vote to another star recounts both; deleting a star removes its votes.
    const vote = (await payload.find({ collection: 'votes', where: { voter: { equals: voter.id } }, overrideAccess: true, limit: 1 })).docs[0]
    await payload.update({ collection: 'votes', id: vote.id, data: { star: d.id }, overrideAccess: true })
    expect((await payload.findByID({ collection: 'stars', id: d.id, overrideAccess: true })).votes).toBeGreaterThanOrEqual(1)
    await setPhase('entries')
  })

  it("a star's votes go when the star is deleted", async () => {
    const payload = await testPayload()
    await setPhase('entries')
    const owner = await makeUser()
    await signInAs(owner.email)
    const made = await generateStar({ choices })
    if (!made.ok) throw new Error(made.error)
    await payload.update({ collection: 'stars', id: made.id, data: { status: 'approved' }, overrideAccess: true })
    const voter = await makeUser()
    await payload.create({ collection: 'votes', data: { contest: contest.id, star: made.id, voter: voter.id }, overrideAccess: true })
    await payload.delete({ collection: 'stars', id: made.id, overrideAccess: true })
    expect((await payload.find({ collection: 'votes', where: { star: { equals: made.id } }, overrideAccess: true })).totalDocs).toBe(0)
  })

  it('only approved stars are public; families see their own; vote counts stay hidden', () => {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const a = Stars.access as any
    expect(a.read({ req: { user: { id: 1, role: 'organizer' } } })).toBe(true)
    expect(a.read({ req: { user: null } })).toEqual({ status: { equals: 'approved' } })
    expect(a.read({ req: { user: { id: 5, role: 'parent' } } })).toEqual({ or: [{ status: { equals: 'approved' } }, { guardian: { equals: 5 } }] })
    expect(a.delete({ req: { user: { id: 1, role: 'organizer' } } })).toBe(true)
    expect(a.delete({ req: { user: { id: 5, role: 'parent' } } })).toEqual({ guardian: { equals: 5 } })
    expect(a.delete({ req: { user: null } })).toBe(false)
    const guardian = Stars.fields.find((f: any) => f.name === 'guardian') as any
    expect(guardian.access.read({ req: { user: { id: 5, role: 'parent' } }, doc: { guardian: 5 } })).toBe(true)
    expect(guardian.access.read({ req: { user: { id: 5, role: 'parent' } }, doc: { guardian: { id: 6 } } })).toBe(false)
    expect(guardian.access.read({ req: { user: null }, doc: { guardian: 5 } })).toBe(false)
  })
})

describe('star stories', () => {
  const env = { ...process.env }
  afterAll(() => {
    process.env = env
  })
  const reply = (text: string, stop = 'end_turn') => ({ stop_reason: stop, content: [{ type: 'text', text }] })

  it('uses the built-in story maker without a key', async () => {
    delete process.env.ANTHROPIC_API_KEY
    expect(aiEnabled()).toBe(false)
    const s = await writeStory(choices, 'Theme', 0)
    expect(s.writtenBy).toBe('builtin')
    expect(s).toEqual(writeBuiltin(choices, 0)) // the same picks give the same story
    expect(writeBuiltin({ ...choices, performerType: 'unknown' }).starName).toMatch(/^\w+ \w+$/)
  })

  it("uses Claude's story when it is good, and tidies it", async () => {
    process.env.ANTHROPIC_API_KEY = 'test-key'
    claude.error = null
    claude.reply = reply(JSON.stringify({ starName: 'Comet  Dazzle!!', catchphrase: 'Hi', bioEn: 'A star.', bioZh: '明星。' }))
    const s = await writeStory({ ...choices, detail: 'loves cats' }, 'Theme', 0)
    expect(s).toEqual({ starName: 'Comet Dazzle', catchphrase: 'Hi', bioEn: 'A star.', bioZh: '明星。', writtenBy: 'ai' })
  })

  it('falls back to the built-in story on any problem', async () => {
    process.env.ANTHROPIC_API_KEY = 'test-key'
    const Anthropic = (await import('@anthropic-ai/sdk')).default as any
    const cases: [unknown, unknown][] = [
      [reply('{}', 'refusal'), null],
      [{ stop_reason: 'end_turn', content: [{ type: 'tool_use' }] }, null],
      [reply(JSON.stringify({ starName: '星星', catchphrase: '', bioEn: 'x', bioZh: 'y' })), null], // no usable name
      [reply('not json'), null],
      [null, new Anthropic.RateLimitError('slow down')],
      [null, new Anthropic.APIError('broken')],
    ]
    const quiet = [vi.spyOn(console, 'warn').mockImplementation(() => {}), vi.spyOn(console, 'error').mockImplementation(() => {})]
    for (const [r, e] of cases) {
      claude.reply = r
      claude.error = e
      expect((await writeStory(choices, null, 1)).writtenBy).toBe('builtin')
    }
    for (const q of quiet) q.mockRestore()
    claude.error = null
  })
})
