import { describe, expect, it } from 'vitest'

import { DEFAULT_CHOICES } from '@/star/options'
import {
  CATALOGUE,
  CMS_OPTIONS,
  catalogueEntry,
  collection,
  firstUnlock,
  lockedOn,
  lockedPicks,
  unlockedOnDay,
  withoutLocked,
} from '@/star/unlocks'

const days = [
  { date: '2027-07-05', items: ['accessory:crown', 'stage:galaxy'] },
  { date: '2027-07-06', items: ['move:fingerheart', 'accessory:crown', 'not:real'] },
  { date: '2027-07-04', items: ['eyes:sparkle'] },
]

describe('daily unlocks', () => {
  it('never offers the basic look, body, skin or hair as a prize', () => {
    const values = CATALOGUE.map((e) => e.value)
    expect(values).not.toContain('accessory:none')
    expect(values).not.toContain('stage:auto')
    expect(values.some((v) => v.startsWith('hairStyle') || v.startsWith('body') || v.startsWith('skin'))).toBe(false)
    expect(CMS_OPTIONS[0].label.zh).toContain('：')
    expect(catalogueEntry('accessory:crown')?.label.en).toBe('Crown')
    expect(catalogueEntry('nope')).toBeUndefined()
  })

  it('counts an item from its first day, ignoring unknown items', () => {
    const first = firstUnlock(days)
    expect(first.get('accessory:crown')).toBe('2027-07-05')
    expect(first.has('not:real')).toBe(false)
  })

  it('locks items until their day, for everyone', () => {
    expect(lockedOn(days, '2027-07-04')).toEqual({
      'accessory:crown': '2027-07-05',
      'stage:galaxy': '2027-07-05',
      'move:fingerheart': '2027-07-06',
    })
    expect(lockedOn(days, '2027-07-06')).toEqual({})
  })

  it('lists what opened on a day, not what opened before', () => {
    expect(unlockedOnDay(days, '2027-07-06').map((e) => e.value)).toEqual(['move:fingerheart'])
    expect(unlockedOnDay(days, '2027-07-09')).toEqual([])
  })

  it('reports the collection and the next unlock', () => {
    const c = collection(days, '2027-07-04')
    expect([c.open.length, c.total, c.next, c.nextCount]).toEqual([1, 4, '2027-07-05', 2])
    expect(collection(days, '2027-08-01').next).toBeNull()
  })

  it('finds and swaps out locked picks', () => {
    const locked = lockedOn(days, '2027-07-01')
    const look = { ...DEFAULT_CHOICES, creatorName: 'Ana', accessory: 'crown', stage: 'galaxy', mouth: 'grin' }
    expect(lockedPicks(look, locked)).toEqual(['accessory:crown', 'stage:galaxy'])
    const fixed = withoutLocked(look, locked)
    expect([fixed.accessory, fixed.stage, fixed.mouth]).toEqual(['none', 'auto', 'grin'])
    expect(lockedPicks(fixed, locked)).toEqual([])
  })
})
