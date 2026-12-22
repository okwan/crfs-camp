import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { saveProfile } from '@/app/(frontend)/[locale]/account/kids/actions'
import type { Camp, Camper, User } from '@/payload-types'
import { DEFAULT_CHOICES } from '@/star/options'
import { dailyReport, dayBounds, familyCamper, getUnlockDays, lockedLabels, pickDay, profileLook, saveProfileLook } from '@/star/profile'

import { cleanUp, makeFamily, makeUser, seededCamp, signInAs, testPayload } from './helpers'

// The seed puts Theme 1 on 2027-07-05..09 and unlocks the crown on 07-05, headphones on 07-06.
describe('star profiles and daily reports', () => {
  let camp: Camp
  let parent: User
  let camper: Camper
  let reg: { id: number }
  beforeAll(async () => {
    camp = await seededCamp('Theme 1')
    ;({ parent, camper, reg } = await makeFamily(camp, { status: 'paid' }))
  })
  afterAll(cleanUp)

  it('reads the unlock days the organizers set', async () => {
    const days = await getUnlockDays(await testPayload())
    expect(days.find((d) => d.items.includes('accessory:crown'))?.date).toBe('2027-07-05')
  })

  it('only lets the family reach their own child', async () => {
    const payload = await testPayload()
    const other = await makeUser('parent')
    expect(await familyCamper(payload, other, camper.id)).toBeNull()
    expect(await familyCamper(payload, null, camper.id)).toBeNull()
    expect(await familyCamper(payload, parent, 'x')).toBeNull()
    expect((await familyCamper(payload, parent, camper.id))?.id).toBe(camper.id)
    expect(await saveProfileLook(payload, other, camper.id, DEFAULT_CHOICES)).toEqual({ ok: false, error: 'auth' })
    expect(await saveProfileLook(payload, null, camper.id, DEFAULT_CHOICES)).toEqual({ ok: false, error: 'auth' })
  })

  it('refuses items that are still locked, and saves once they open', async () => {
    const payload = await testPayload()
    const look = { ...DEFAULT_CHOICES, accessory: 'crown', detail: 'a secret' }
    expect(await saveProfileLook(payload, parent, camper.id, look, '2027-07-04')).toEqual({ ok: false, error: 'locked' })
    expect(await saveProfileLook(payload, parent, camper.id, { ...look, eyes: 'lasers' }, '2027-07-05')).toEqual({ ok: false, error: 'invalid' })
    expect(await saveProfileLook(payload, parent, camper.id, look, '2027-07-05')).toEqual({ ok: true })
    const saved = await payload.findByID({ collection: 'campers', id: camper.id, overrideAccess: true })
    const avatar = saved.avatar as typeof look
    // The child's first name rides along; free text never does.
    expect([avatar.accessory, avatar.creatorName, avatar.detail]).toEqual(['crown', 'Kit', ''])
    expect(saved.avatarSavedAt).toBeTruthy()
    expect(profileLook(saved).accessory).toBe('crown')
    // Already worn, so it stays even if its day moves later; other locked items still can't be picked.
    expect(await saveProfileLook(payload, parent, camper.id, { ...look, eyeSize: 4 }, '2027-07-01')).toEqual({ ok: true })
    expect(await saveProfileLook(payload, parent, camper.id, { ...look, stage: 'galaxy' }, '2027-07-01')).toEqual({ ok: false, error: 'locked' })
    expect(profileLook({ firstName: 'Mo', avatar: null })).toEqual({ ...DEFAULT_CHOICES, creatorName: 'Mo' })
  })

  it('saves through the page action for the signed-in parent only', async () => {
    await signInAs(parent.email)
    expect(await saveProfile({ camperId: camper.id, choices: { ...DEFAULT_CHOICES, mouth: 'smile' } })).toEqual({ ok: true })
    await signInAs(null)
    expect(await saveProfile({ camperId: camper.id, choices: DEFAULT_CHOICES })).toEqual({ ok: false, error: 'auth' })
  })

  it('picks a sensible day to report on', () => {
    const days = ['2027-07-05', '2027-07-06', '2027-07-07']
    expect(pickDay(days, '2027-07-06', '2027-01-01')).toBe('2027-07-06')
    expect(pickDay(days, 'nonsense', '2027-07-07')).toBe('2027-07-07')
    expect(pickDay(days, undefined, '2027-08-01')).toBe('2027-07-07')
    expect(pickDay(days, undefined, '2027-01-01')).toBe('2027-07-05')
    expect(pickDay([], undefined, '2027-01-01')).toBe('2027-01-01')
  })

  it('finds where a Vancouver day starts and ends', () => {
    const [start, end] = dayBounds('2027-07-06')
    expect(start.toISOString()).toBe('2027-07-06T07:00:00.000Z')
    expect(end.toISOString()).toBe('2027-07-07T07:00:00.000Z')
    // Whatever the offset that day (BC's clock rules change), the bounds are local midnights.
    const local = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'America/Vancouver' })
    const [winter] = dayBounds('2027-01-06')
    expect([local(winter), local(new Date(winter.getTime() - 1))]).toEqual(['2027-01-06', '2027-01-05'])
  })

  it('reports a camp day: attendance, plan, unlocks, message and photos', async () => {
    const payload = await testPayload()
    await payload.create({
      collection: 'attendance',
      overrideAccess: true,
      data: { date: '2027-07-06', status: 'late', registration: reg.id, camp: camp.id, camper: camper.id },
    })
    const r = await dailyReport(payload, parent, camper, { day: '2027-07-06', locale: 'en', today: '2027-07-06' })
    expect(r.when).toBe('today')
    expect(r.days).toContain('2027-07-09')
    expect(r.camp).toMatchObject({ day: 2 })
    expect(r.attendance).toBe('late')
    expect(r.activities.length).toBeGreaterThan(0)
    expect(r.unlocks.map((u) => u.value)).toContain('accessory:headphones')
    expect(r.messages.join(' ')).toMatch(/K-pop/)
    expect(r.photos).toBeGreaterThanOrEqual(0)

    const zh = await dailyReport(payload, parent, camper, { day: '2027-07-06', locale: 'zh', today: '2027-07-10' })
    expect(zh.when).toBe('past')
    expect(zh.messages.join(' ')).toMatch(/舞蹈/)
  })

  it('keeps future days to the plan, with no prizes or attendance yet', async () => {
    const payload = await testPayload()
    const r = await dailyReport(payload, parent, camper, { locale: 'en', today: '2027-01-01' })
    expect([r.date, r.when, r.attendance, r.unlocks.length, r.messages.length]).toEqual(['2027-07-05', 'future', null, 0, 0])
  })

  it('says when a child has no camp yet', async () => {
    const payload = await testPayload()
    const lone = await payload.create({
      collection: 'campers',
      overrideAccess: true,
      data: {
        guardian: parent.id,
        firstName: 'Lu',
        lastName: 'Tester',
        dateOfBirth: '2019-01-01T00:00:00.000Z',
        emergencyContact: { name: 'A', phone: '604-555-0100' },
      },
    })
    const r = await dailyReport(payload, parent, lone, { locale: 'en', today: '2027-07-05' })
    expect([r.days, r.camp, r.date]).toEqual([[], null, '2027-07-05'])
    expect(r.unlocks.map((u) => u.value)).toContain('accessory:crown')
  })

  it('says when each locked item opens, leaving out what the child already wears', () => {
    const days = [{ date: '2027-07-08', items: ['move:robot', 'accessory:crown'] }]
    const plain = { firstName: 'Mia', avatar: null }
    expect(lockedLabels(plain, days, '2027-07-07', 'en', 'Unlocks {date}')).toEqual({
      'move:robot': expect.stringMatching(/^Unlocks .*Jul.* 8/),
      'accessory:crown': expect.stringMatching(/^Unlocks .*Jul.* 8/),
    })
    const crowned = { firstName: 'Mia', avatar: { ...DEFAULT_CHOICES, accessory: 'crown' } }
    expect(Object.keys(lockedLabels(crowned, days, '2027-07-07', 'zh', '{date}'))).toEqual(['move:robot'])
    expect(lockedLabels(plain, days, '2027-07-08', 'en', '{date}')).toEqual({})
  })

  it('names each unlock day by its date', async () => {
    const payload = await testPayload()
    const doc = await payload.create({
      collection: 'daily-unlocks',
      overrideAccess: true,
      data: { unlocksOn: '2030-01-02T20:00:00.000Z', items: ['pattern:dots'] },
    })
    expect(doc.title).toBe('2030-01-02')
    await payload.delete({ collection: 'daily-unlocks', id: doc.id, overrideAccess: true })
  })
})
