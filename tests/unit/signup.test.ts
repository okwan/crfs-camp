import { describe, expect, it } from 'vitest'

import { getSignupDictionary } from '@/i18n/signup'
import type { Season } from '@/payload-types'
import { newTicketCode, signupWindow } from '@/signup/server'
import { signupErrors, type CampForCheck } from '@/signup/validate'

const t = getSignupDictionary('en')
const NOW = Date.parse('2027-03-01T12:00:00.000Z')
const camp: CampForCheck = { startDate: '2027-07-05T16:00:00.000Z', minAge: 6, maxAge: 9, spotsLeft: 10 }

const complete = {
  campId: '1',
  camper: 'new',
  firstName: 'Mia',
  lastName: 'Chen',
  dateOfBirth: '2019-03-02',
  guardianName: 'Grace Chen',
  guardianPhone: '604-555-0123',
  emergencyName: 'Wei Chen',
  emergencyPhone: '604-555-0456',
  photos: 'yes',
  video: 'no',
  waiverAgree: 'on',
  waiverName: 'Grace Chen',
}

const check = (v: Record<string, string>, ctx: Partial<Parameters<typeof signupErrors>[2]> = {}) =>
  signupErrors(v, t, { camp, existing: null, now: NOW, ...ctx })

describe('sign-up form checks', () => {
  it('accepts a complete form', () => {
    expect(check(complete)).toEqual({})
  })

  it('lists every missing answer on an empty form', () => {
    const errors = signupErrors({}, t, { camp: null, existing: null, now: NOW })
    expect(Object.keys(errors).sort()).toEqual(
      [
        'campId',
        'dateOfBirth',
        'emergencyName',
        'emergencyPhone',
        'firstName',
        'guardianName',
        'guardianPhone',
        'lastName',
        'photos',
        'video',
        'waiverAgree',
        'waiverName',
      ].sort(),
    )
    expect(errors.campId).toBe(t.errCamp)
    expect(errors.photos).toBe(t.errConsent)
    expect(errors.waiverAgree).toBe(t.errWaiver)
  })

  it('refuses a full camp', () => {
    expect(check(complete, { camp: { ...camp, spotsLeft: 0 } }).campId).toBe(t.errCampFull)
  })

  it('takes a camp with no limit on spots', () => {
    expect(check(complete, { camp: { ...camp, spotsLeft: null } })).toEqual({})
  })

  it('checks the age on the first day of camp', () => {
    // Turns 6 on July 5, the first day: old enough.
    expect(check({ ...complete, dateOfBirth: '2021-07-05' })).toEqual({})
    // Turns 6 on July 6: still 5 on the first day.
    expect(check({ ...complete, dateOfBirth: '2021-07-06' }).dateOfBirth).toBe(
      'This camp is for ages 6–9. On the first day, this child will be 5.',
    )
    // Already 10.
    expect(check({ ...complete, dateOfBirth: '2017-01-01' }).dateOfBirth).toContain('will be 10')
  })

  it('puts the age problem on the child picker for a child already on the account', () => {
    const errors = check({ ...complete, camper: '7', firstName: '', lastName: '', dateOfBirth: '' }, {
      existing: { dateOfBirth: '2015-01-01T00:00:00.000Z' },
    })
    expect(Object.keys(errors)).toEqual(['camper'])
  })

  it('does not ask again for the name and birthday of a child already on the account', () => {
    expect(
      check({ ...complete, camper: '7', firstName: '', lastName: '', dateOfBirth: '' }, {
        existing: { dateOfBirth: '2019-03-02T00:00:00.000Z' },
      }),
    ).toEqual({})
  })

  it('refuses a saved child mixed with a new child’s name', () => {
    const existing = { dateOfBirth: '2019-03-02T00:00:00.000Z' }
    expect(check({ ...complete, camper: '7' }, { existing }).camper).toBe(t.errCamperMix)
    expect(check({ ...complete, camper: '7', firstName: '', lastName: '', dateOfBirth: '' }, { existing })).toEqual({})
  })

  it('closes a camp on its first day, Vancouver time', () => {
    // 11:30 p.m. the night before, then half an hour after midnight.
    expect(check(complete, { now: Date.parse('2027-07-05T06:30:00.000Z') }).campId).toBeUndefined()
    expect(check(complete, { now: Date.parse('2027-07-05T07:30:00.000Z') }).campId).toBe(t.errCampStarted)
  })

  it('refuses the same child twice in one camp', () => {
    const errors = check({ ...complete, camper: '7', firstName: '', lastName: '', dateOfBirth: '' }, { existing: { dateOfBirth: '2019-03-02T00:00:00.000Z' }, alreadySignedUp: true })
    expect(errors.camper).toBe(t.errDuplicate)
  })

  it('refuses impossible birthdays', () => {
    expect(check({ ...complete, dateOfBirth: '2028-01-01' }).dateOfBirth).toBe(t.errDate) // future
    expect(check({ ...complete, dateOfBirth: '1980-01-01' }).dateOfBirth).toBe(t.errDate)
    expect(check({ ...complete, dateOfBirth: 'not a date' }).dateOfBirth).toBe(t.errDate)
  })

  it('needs a clear yes or no for photos and video', () => {
    expect(check({ ...complete, photos: 'maybe' }).photos).toBe(t.errConsent)
    expect(check({ ...complete, video: '' }).video).toBe(t.errConsent)
  })

  it('shows the messages in Chinese for Chinese families', () => {
    const zh = getSignupDictionary('zh')
    const errors = signupErrors({ ...complete, dateOfBirth: '2021-07-06' }, zh, { camp, existing: null, now: NOW })
    expect(errors.dateOfBirth).toBe('该营期适合 6–9 岁。开营第一天，这个孩子将是 5 岁。')
  })
})

describe('sign-up window', () => {
  const season = (opens?: string, closes?: string) => ({ id: 1, signupOpens: opens, signupCloses: closes }) as Season
  const day = 24 * 60 * 60 * 1000
  const iso = (ms: number) => new Date(Date.now() + ms).toISOString()

  it('is closed with no published season', () => {
    expect(signupWindow(null).state).toBe('none')
  })
  it('says when it opens if it has not yet', () => {
    expect(signupWindow(season(iso(day))).state).toBe('not_yet')
  })
  it('is open between the dates, or with no dates set', () => {
    expect(signupWindow(season(iso(-day), iso(day))).state).toBe('open')
    expect(signupWindow(season()).state).toBe('open')
  })
  it('closes after the closing date', () => {
    expect(signupWindow(season(iso(-2 * day), iso(-day))).state).toBe('closed')
  })
})

describe('ticket codes', () => {
  it('are easy to read out: no 0, O, 1, I or L', () => {
    for (let i = 0; i < 500; i++) expect(newTicketCode()).toMatch(/^CRFS-[2-9A-HJKMNP-Z]{6}$/)
  })
  it('rarely repeat', () => {
    const codes = new Set(Array.from({ length: 2000 }, newTicketCode))
    expect(codes.size).toBeGreaterThan(1995)
  })
})
