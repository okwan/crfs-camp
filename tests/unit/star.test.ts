import { describe, expect, it } from 'vitest'

import type { Contest } from '@/payload-types'
import { DEFAULT_CHOICES, cleanCreatorName, cleanDetail, randomLook, validChoices } from '@/star/options'
import { dailyShuffle, rankStars } from '@/star/ranking'
import { contestPhase, voteDecision } from '@/star/voting'

const star = (id: number, votes: number) => ({ id, votes })

describe('ranking and ties', () => {
  it('orders by votes and keeps the top 3', () => {
    const r = rankStars([star(1, 5), star(2, 9), star(3, 7), star(4, 2)])
    expect(r.map((x) => [x.star.id, x.place])).toEqual([
      [2, 1],
      [3, 2],
      [1, 3],
    ])
  })

  it('tied stars share a place and the next place is skipped', () => {
    const r = rankStars([star(1, 5), star(2, 5), star(3, 4), star(4, 3)])
    expect(r.map((x) => x.place)).toEqual([1, 1, 3])
  })

  it('a tie at third place lets every tied star in', () => {
    const r = rankStars([star(1, 9), star(2, 8), star(3, 4), star(4, 4), star(5, 4), star(6, 1)])
    expect(r.map((x) => [x.star.id, x.place])).toEqual([
      [1, 1],
      [2, 2],
      [3, 3],
      [4, 3],
      [5, 3],
    ])
  })

  it('everyone tied for first are all winners', () => {
    expect(rankStars([star(1, 2), star(2, 2), star(3, 2), star(4, 2)]).every((x) => x.place === 1)).toBe(true)
  })

  it('stars with no votes are never placed', () => {
    expect(rankStars([star(1, 0), star(2, 0)])).toEqual([])
    expect(rankStars([star(1, 1), star(2, 0)]).map((x) => x.star.id)).toEqual([1])
  })

  it('does not change the list it was given', () => {
    const list = [star(1, 1), star(2, 3)]
    rankStars(list)
    expect(list.map((s) => s.id)).toEqual([1, 2])
  })
})

describe('daily shuffle', () => {
  const items = Array.from({ length: 20 }, (_, i) => ({ id: i + 1 }))
  it('is the same all day and changes the next day', () => {
    const a = dailyShuffle(items, '2027-06-01').map((x) => x.id)
    expect(dailyShuffle(items, '2027-06-01').map((x) => x.id)).toEqual(a)
    expect(dailyShuffle(items, '2027-06-02').map((x) => x.id)).not.toEqual(a)
    expect([...a].sort((x, y) => x - y)).toEqual(items.map((x) => x.id))
  })
})

describe('contest phases', () => {
  const c = {
    entriesOpen: '2027-05-01T07:00:00.000Z',
    entriesClose: '2027-05-30T07:00:00.000Z',
    votingOpens: '2027-06-01T07:00:00.000Z',
    votingCloses: '2027-06-15T07:00:00.000Z',
  } as Contest
  const at = (iso: string) => contestPhase(c, Date.parse(iso))
  it('moves from soon to entries to judging to voting to results', () => {
    expect(contestPhase(null)).toBe('none')
    expect(at('2027-04-30T00:00:00Z')).toBe('soon')
    expect(at('2027-05-01T07:00:00Z')).toBe('entries')
    expect(at('2027-05-30T07:00:00Z')).toBe('entries') // the closing moment still counts
    expect(at('2027-05-31T00:00:00Z')).toBe('judging')
    expect(at('2027-06-10T00:00:00Z')).toBe('voting')
    expect(at('2027-06-20T00:00:00Z')).toBe('results')
  })
  it('goes straight to results when no voting dates are set', () => {
    const noVote = { ...c, votingOpens: null, votingCloses: null } as Contest
    expect(contestPhase(noVote, Date.parse('2027-05-31T00:00:00Z'))).toBe('results')
  })
})

describe('voting rules', () => {
  const base = {
    phase: 'voting' as const,
    contestId: 10,
    star: { id: 5, status: 'approved', contestId: 10, ownerId: 99 },
    userId: 1,
    mine: [] as number[],
    limit: 3,
  }
  it('adds a vote and says how many are left', () => {
    expect(voteDecision(base)).toEqual({ action: 'add', left: 2 })
    expect(voteDecision({ ...base, mine: [7, 8] })).toEqual({ action: 'add', left: 0 })
  })
  it('a second tap on the same star takes the vote back', () => {
    expect(voteDecision({ ...base, mine: [5, 7, 8] })).toEqual({ action: 'remove', left: 1 })
  })
  it('stops at the limit', () => {
    expect(voteDecision({ ...base, mine: [6, 7, 8] })).toEqual({ error: 'limit' })
    expect(voteDecision({ ...base, limit: 1, mine: [6] })).toEqual({ error: 'limit' })
  })
  it('never lets a family vote for their own star', () => {
    expect(voteDecision({ ...base, userId: 99 })).toEqual({ error: 'own' })
  })
  it('only while voting is open', () => {
    for (const phase of ['none', 'soon', 'entries', 'judging', 'results'] as const) {
      expect(voteDecision({ ...base, phase })).toEqual({ error: 'closed' })
    }
  })
  it('only approved stars in this contest', () => {
    expect(voteDecision({ ...base, star: null })).toEqual({ error: 'invalid' })
    expect(voteDecision({ ...base, star: { ...base.star, status: 'submitted' } })).toEqual({ error: 'invalid' })
    expect(voteDecision({ ...base, star: { ...base.star, contestId: 9 } })).toEqual({ error: 'invalid' })
  })
})

describe('star choices', () => {
  const ok = { ...DEFAULT_CHOICES, creatorName: 'Hana' }
  it('accepts the defaults with a name', () => {
    expect(validChoices(ok)).toMatchObject({ creatorName: 'Hana' })
  })
  it('needs a name', () => {
    expect(validChoices({ ...ok, creatorName: '' })).toBeNull()
  })
  it('refuses picks that are not on the lists', () => {
    expect(validChoices({ ...ok, hairStyle: 'mohawk-of-doom' })).toBeNull()
    expect(validChoices({ ...ok, skin: 99 })).toBeNull()
    expect(validChoices({ ...ok, eyeSize: 9 })).toBeNull()
  })
  it('fills in newer picks for older stars', () => {
    const { body: _b, eyes: _e, glow: _g, ...older } = ok
    expect(validChoices(older)).toMatchObject({ body: DEFAULT_CHOICES.body, eyes: DEFAULT_CHOICES.eyes, glow: DEFAULT_CHOICES.glow })
  })
  it('a random look is always valid and keeps the name', () => {
    for (let i = 0; i < 200; i++) expect(validChoices(randomLook(ok))).toMatchObject({ creatorName: 'Hana' })
  })
  it('keeps only a first name, in any language', () => {
    expect(cleanCreatorName('  Hana Park ')).toBe('Hana')
    expect(cleanCreatorName('小明')).toBe('小明')
    expect(cleanCreatorName("O'Neil-Smith2")).toBe("O'Neil-Smith")
    expect(cleanCreatorName('stupid')).toBe('')
  })
  it('strips phone numbers, links and unkind words from the fun detail', () => {
    expect(cleanDetail('call me 604-555-0123')).toBe('call me')
    expect(cleanDetail('see https://example.com now')).toBe('see now')
    expect(cleanDetail('I love my dog')).toBe('I love my dog')
    expect(cleanDetail('I hate broccoli')).toBe('')
    expect(cleanDetail('x'.repeat(100))).toHaveLength(60)
  })
})
