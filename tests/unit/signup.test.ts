import { describe, expect, it } from 'vitest'

import { getSignupDictionary } from '@/i18n/signup'
import type { Season } from '@/payload-types'
import { newTicketCode, signupWindow } from '@/signup/server'
import { listNames, money, readSignupForm, totalFee, type KidAnswers, type SignupAnswers } from '@/signup/form'
import { signupErrors, type CampForCheck, type SavedChild } from '@/signup/validate'

const t = getSignupDictionary('en')
const NOW = Date.parse('2027-03-01T12:00:00.000Z')
const camp: CampForCheck = { id: 1, name: 'Theme 1', startDate: '2027-07-05T16:00:00.000Z', minAge: 6, maxAge: 9, spotsLeft: 10 }
const later: CampForCheck = { id: 2, name: 'Theme 2', startDate: '2027-07-12T16:00:00.000Z', minAge: 6, maxAge: 12, spotsLeft: 10 }
const mia: SavedChild = { id: 7, firstName: 'Mia', lastName: 'Chen', dateOfBirth: '2019-03-02T00:00:00.000Z', signedUpFor: [] }

const kid = (extra: Partial<KidAnswers> = {}): KidAnswers => ({
  key: 'n1',
  savedId: null,
  campIds: [1],
  firstName: 'Mia',
  lastName: 'Chen',
  dateOfBirth: '2019-03-02',
  allergies: '',
  medical: '',
  supportNeeds: '',
  photos: 'yes',
  video: 'no',
  ...extra,
})
const saved = (extra: Partial<KidAnswers> = {}) => kid({ key: 's7', savedId: 7, firstName: '', lastName: '', dateOfBirth: '', ...extra })
const family = (...kids: KidAnswers[]): SignupAnswers => ({
  kids,
  guardianName: 'Grace Chen',
  guardianPhone: '604-555-0123',
  emergencyName: 'Wei Chen',
  emergencyRelationship: '',
  emergencyPhone: '604-555-0456',
  waiverAgree: 'on',
  waiverName: 'Grace Chen',
})

const check = (v: SignupAnswers, ctx: Partial<Parameters<typeof signupErrors>[2]> = {}) =>
  signupErrors(v, t, { camps: [camp, later], saved: [], now: NOW, ...ctx })

describe('sign-up form checks', () => {
  it('accepts a complete form, for one child or several', () => {
    expect(check(family(kid()))).toEqual({})
    expect(check(family(saved({ campIds: [1, 2] }), kid({ key: 'n1', firstName: 'Leo' })), { saved: [mia] })).toEqual({})
  })

  it('lists every missing answer on an empty form', () => {
    const errors = check(readSignupForm(Object.entries({ kid: 'n1' }).reduce((f, [k, v]) => (f.set(k, v), f), new FormData())))
    expect(Object.keys(errors).sort()).toEqual(
      [
        'n1-camps',
        'n1-dateOfBirth',
        'n1-firstName',
        'n1-lastName',
        'n1-photos',
        'n1-video',
        'emergencyName',
        'emergencyPhone',
        'guardianName',
        'guardianPhone',
        'waiverAgree',
        'waiverName',
      ].sort(),
    )
    expect(errors['n1-camps']).toBe(t.errCamp)
    expect(errors['n1-photos']).toBe(t.errConsent)
    expect(errors.waiverAgree).toBe(t.errWaiver)
  })

  it('needs at least one child, and not too many', () => {
    expect(check(family()).kids).toBe(t.errNoKids)
    const many = Array.from({ length: 11 }, (_, i) => kid({ key: `n${i + 1}`, firstName: `Kid${i}` }))
    expect(check(family(...many), { camps: [{ ...camp, spotsLeft: null }] }).kids).toContain('up to 10')
  })

  it('refuses a full camp, and takes one with no limit', () => {
    expect(check(family(kid()), { camps: [{ ...camp, spotsLeft: 0 }] })).toEqual({ 'n1-camps': 'Theme 1 is full.' })
    expect(check(family(kid()), { camps: [{ ...camp, spotsLeft: null }] })).toEqual({})
  })

  it('counts brothers and sisters together against the spots left', () => {
    const two = family(kid(), kid({ key: 'n2', firstName: 'Leo' }))
    const errors = check(two, { camps: [{ ...camp, spotsLeft: 1 }] })
    expect(Object.keys(errors)).toEqual(['n1-camps', 'n2-camps'])
    expect(errors['n1-camps']).toContain('(1 left)')
    expect(check(two, { camps: [{ ...camp, spotsLeft: 2 }] })).toEqual({})
  })

  it('checks the age on the first day of each camp', () => {
    // Turns 6 on July 5, the first day: old enough.
    expect(check(family(kid({ dateOfBirth: '2021-07-05' })))).toEqual({})
    // Turns 6 on July 6: still 5 on the first day, but 6 a week later.
    expect(check(family(kid({ dateOfBirth: '2021-07-06', campIds: [1, 2] })))).toEqual({
      'n1-camps': 'Theme 1 is for ages 6–9. Mia will be 5 on the first day.',
    })
    // A saved child who is already 10.
    const old = { ...mia, dateOfBirth: '2017-01-01T00:00:00.000Z' }
    expect(check(family(saved()), { saved: [old] })['s7-camps']).toContain('Mia will be 10')
  })

  it('refuses a child who is not on this account', () => {
    expect(check(family(saved())).kids).toBe(t.errUnknownKid)
  })

  it('refuses the same new child twice, or one already on the account', () => {
    expect(check(family(kid(), kid({ key: 'n2', firstName: ' mia' })))['n2-firstName']).toContain('already on this form')
    expect(check(family(kid()), { saved: [mia] })['n1-firstName']).toContain('already on this form or your account')
    // Twins share a birthday and a last name.
    expect(check(family(kid(), kid({ key: 'n2', firstName: 'Leo' })))).toEqual({})
  })

  it('closes a camp on its first day, Vancouver time', () => {
    // 11:30 p.m. the night before, then half an hour after midnight.
    expect(check(family(kid()), { now: Date.parse('2027-07-05T06:30:00.000Z') })).toEqual({})
    expect(check(family(kid()), { now: Date.parse('2027-07-05T07:30:00.000Z') })['n1-camps']).toContain('already started')
  })

  it('refuses the same child twice in one camp, and a camp from another year', () => {
    expect(check(family(saved()), { saved: [{ ...mia, signedUpFor: [1] }] })['s7-camps']).toBe('Mia is already signed up for Theme 1.')
    expect(check(family(kid({ campIds: [99] })))['n1-camps']).toBe(t.errCamp)
  })

  it('refuses impossible birthdays', () => {
    for (const dateOfBirth of ['2028-01-01', '1980-01-01', 'not a date']) {
      expect(check(family(kid({ dateOfBirth })))).toEqual({ 'n1-dateOfBirth': t.errDate })
    }
  })

  it('needs a clear yes or no for photos and video, for each child', () => {
    const errors = check(family(kid({ photos: 'maybe' }), kid({ key: 'n2', firstName: 'Leo', video: '' })))
    expect(errors).toEqual({ 'n1-photos': t.errConsent, 'n2-video': t.errConsent })
  })

  it('shows the messages in Chinese for Chinese families', () => {
    const errors = signupErrors(family(kid({ dateOfBirth: '2021-07-06' })), getSignupDictionary('zh'), { camps: [camp], saved: [], now: NOW })
    expect(errors['n1-camps']).toBe('Theme 1 适合 6–9 岁。开营第一天，Mia 将是 5 岁。')
  })
})

describe('reading the form', () => {
  it('keeps each child’s answers apart and ignores children who are not ticked', () => {
    const f = new FormData()
    f.append('kid', 's7')
    f.append('kid', 'n1')
    f.append('kid', 'n1')
    f.append('kid', 'x9; drop')
    f.append('s7-camps', '1')
    f.append('s7-camps', '2')
    f.append('s7-camps', 'nope')
    f.append('s7-allergies', ' Peanuts ')
    f.append('n1-firstName', 'Leo')
    f.append('s8-allergies', 'Not coming')
    const { kids } = readSignupForm(f)
    expect(kids.map((k) => [k.key, k.savedId, k.campIds, k.firstName, k.allergies])).toEqual([
      ['s7', 7, [1, 2], '', 'Peanuts'],
      ['n1', null, [], 'Leo', ''],
    ])
  })

  it('adds up fees to the cent, and gives no total while one is unknown', () => {
    expect(totalFee([150, 62.1, 0.2])).toBe(212.3)
    expect(totalFee([150, null])).toBeNull()
    expect([money(600), money(62.5)]).toEqual(['$600', '$62.50'])
  })

  it('lists names in both languages', () => {
    expect(listNames(['Mia', 'Leo'], 'en')).toBe('Mia and Leo')
    expect(listNames(['小美', '小乐'], 'zh')).toBe('小美和小乐')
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
