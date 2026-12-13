import { describe, expect, it } from 'vitest'

import { campDates, localDate } from '@/attendance/server'
import { ageOn, campDay, daysUntil, formatDate, formatRange, formatTime } from '@/signup/dates'

// Camps start at 9 a.m. Vancouver time, stored as UTC (16:00Z in summer).
const JUNIOR = { startDate: '2027-07-05T16:00:00.000Z', endDate: '2027-07-09T16:00:00.000Z' }

describe('camp days', () => {
  it('day 1 is the start date and each day after is one later', () => {
    expect(localDate(campDay(JUNIOR.startDate, 1))).toBe('2027-07-05')
    expect(localDate(campDay(JUNIOR.startDate, 3))).toBe('2027-07-07')
    expect(localDate(campDay(JUNIOR.startDate, 5))).toBe('2027-07-09')
  })

  it('lists every day of a camp, start and end included', () => {
    expect(campDates(JUNIOR)).toEqual([
      { day: 1, date: '2027-07-05' },
      { day: 2, date: '2027-07-06' },
      { day: 3, date: '2027-07-07' },
      { day: 4, date: '2027-07-08' },
      { day: 5, date: '2027-07-09' },
    ])
  })

  it('a one-day camp has one day', () => {
    expect(campDates({ startDate: JUNIOR.startDate, endDate: JUNIOR.startDate })).toEqual([{ day: 1, date: '2027-07-05' }])
  })

  it('keeps the right dates across the November clock change', () => {
    // Clocks go back on Sunday Nov 7, 2027. A camp from Sat Nov 6 to Mon Nov 8 at 9 a.m.
    const camp = { startDate: '2027-11-06T16:00:00.000Z', endDate: '2027-11-08T17:00:00.000Z' }
    expect(campDates(camp).map((d) => d.date)).toEqual(['2027-11-06', '2027-11-07', '2027-11-08'])
  })

  it('keeps the right dates across the March clock change', () => {
    // Clocks go forward on Sunday Mar 14, 2027 (spring break camp, 9 a.m. starts).
    const camp = { startDate: '2027-03-13T17:00:00.000Z', endDate: '2027-03-15T16:00:00.000Z' }
    expect(campDates(camp).map((d) => d.date)).toEqual(['2027-03-13', '2027-03-14', '2027-03-15'])
  })

  it('uses Vancouver dates, not UTC dates, for late-evening times', () => {
    // 8 p.m. July 5 in Vancouver is already July 6 in UTC.
    expect(localDate('2027-07-06T03:00:00.000Z')).toBe('2027-07-05')
  })
})

describe('ages', () => {
  it('counts whole years on the first day of camp', () => {
    expect(ageOn('2019-03-02T00:00:00.000Z', JUNIOR.startDate)).toBe(8)
    expect(ageOn('2019-07-05T00:00:00.000Z', JUNIOR.startDate)).toBe(8) // birthday on day 1
    expect(ageOn('2019-07-06T00:00:00.000Z', JUNIOR.startDate)).toBe(7) // birthday on day 2
  })

  it('handles a Feb 29 birthday', () => {
    expect(ageOn('2020-02-29T00:00:00.000Z', '2027-02-28T17:00:00.000Z')).toBe(6)
    expect(ageOn('2020-02-29T00:00:00.000Z', '2027-03-01T17:00:00.000Z')).toBe(7)
  })
})

describe('formatting', () => {
  it('writes dates and times in English and Chinese', () => {
    expect(formatDate(JUNIOR.startDate, 'en')).toBe('July 5')
    expect(formatDate(JUNIOR.startDate, 'zh')).toBe('7月5日')
    expect(formatRange(JUNIOR.startDate, JUNIOR.endDate, 'en')).toBe('July 5 – July 9')
    expect(formatTime('09:30', 'en')).toMatch(/^9:30\sa\.m\.$/)
    expect(formatTime('14:30', 'en')).toMatch(/^2:30\sp\.m\.$/)
    expect(formatTime('14:30', 'zh')).toBe('14:30') // 24-hour clock, as usual in Chinese
  })

  it('counts days to go, rounding up', () => {
    const inTwoAndABit = new Date(Date.now() + 2.2 * 24 * 60 * 60 * 1000).toISOString()
    expect(daysUntil(inTwoAndABit)).toBe(3)
  })
})
