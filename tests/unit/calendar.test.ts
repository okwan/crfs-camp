import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  activityEvents,
  addDays,
  dayEvents,
  hoursShown,
  toCalendarCamp,
  type CalendarCampInput,
} from '@/schedule/calendar'
import { fetchOutsideEvents, isGoogleCalendarIcs, parseIcs, toVancouver } from '@/schedule/googleCalendar'
import { buildIcs, foldLine, icsText } from '@/schedule/ics'
import { formatHours } from '@/signup/dates'

// Theme 1: Monday July 5 to Friday July 9, 2027 (stored as 9 a.m. Vancouver = 16:00Z).
const THEME_1: CalendarCampInput = {
  id: 7,
  name: 'Theme 1',
  startDate: '2027-07-05T16:00:00.000Z',
  endDate: '2027-07-09T16:00:00.000Z',
  location: 'Richmond',
  schedule: [
    {
      day: 1,
      theme: 'Welcome day',
      items: [
        { start: '9:30', end: '10:30', activity: 'Warm-up games', place: 'Main hall' },
        { start: '09:00', end: '09:30', activity: 'Drop-off' },
        { start: '12:30', activity: 'Pick-up' },
      ],
    },
    { day: 3, theme: null, items: [{ start: '10:00', activity: 'Park games', place: null }] },
  ],
}

describe('camp calendar', () => {
  const camp = toCalendarCamp(THEME_1)

  it('has every day from start to end, 9 a.m. to 1 p.m. unless the CMS says otherwise', () => {
    expect(camp.days.map((d) => d.date)).toEqual(['2027-07-05', '2027-07-06', '2027-07-07', '2027-07-08', '2027-07-09'])
    expect(camp.firstDay).toBe('2027-07-05')
    expect(camp.lastDay).toBe('2027-07-09')
    expect([camp.start, camp.end]).toEqual(['09:00', '13:00'])
    expect(toCalendarCamp({ ...THEME_1, dailyStart: '8:30', dailyEnd: '15:00' }).days[0].end).toBe('15:00')
  })

  it('sorts each day’s activities by time and pads times', () => {
    expect(camp.days[0].items.map((i) => i.start)).toEqual(['09:00', '09:30', '12:30'])
    expect(camp.days[0].theme).toBe('Welcome day')
    expect(camp.days[1].items).toEqual([])
  })

  it('month view: one event per day, named with the day’s theme', () => {
    const events = dayEvents(camp)
    expect(events).toHaveLength(5)
    expect(events[0]).toMatchObject({ title: 'Theme 1 · Welcome day', start: '2027-07-05T09:00', end: '2027-07-05T13:00' })
    expect(events[1].title).toBe('Theme 1')
  })

  it('week view: one event per activity; open-ended ones run to the next or the end of day', () => {
    const events = activityEvents(camp)
    const monday = events.filter((e) => e.start.startsWith('2027-07-05'))
    expect(monday.map((e) => [e.title, e.start.slice(11), e.end.slice(11)])).toEqual([
      ['Drop-off', '09:00', '09:30'],
      ['Warm-up games', '09:30', '10:30'],
      ['Pick-up', '12:30', '13:00'],
    ])
    expect(monday[0].place).toBe('Richmond') // no place → the camp's location
    // A day with nothing planned is one block for the whole day.
    expect(events.find((e) => e.start.startsWith('2027-07-06'))).toMatchObject({ kind: 'day', end: '2027-07-06T13:00' })
    // An activity after the day's end, with no end time, gets half an hour.
    const late = toCalendarCamp({ ...THEME_1, schedule: [{ day: 1, items: [{ start: '14:00', activity: 'Late' }] }] })
    expect(activityEvents(late)[0].end).toBe('2027-07-05T14:30')
    const backwards = toCalendarCamp({ ...THEME_1, schedule: [{ day: 1, items: [{ start: '11:00', end: '10:00', activity: 'Oops' }] }] })
    expect(activityEvents(backwards)[0].end).toBe('2027-07-05T11:30')
  })

  it('the week view shows the hours in use, with some air', () => {
    expect(hoursShown([camp])).toEqual({ min: '08:00', max: '14:00' })
    expect(hoursShown([])).toEqual({ min: '08:00', max: '14:00' })
    const long = toCalendarCamp({ ...THEME_1, dailyStart: '07:00', dailyEnd: '17:15' })
    expect(hoursShown([long])).toEqual({ min: '06:00', max: '18:00' })
  })

  it('adds days across months', () => {
    expect(addDays('2027-07-30', 3)).toBe('2027-08-02')
    expect(addDays('2027-07-05', -31)).toBe('2027-06-04')
  })

  it('formats daily hours', () => {
    expect(formatHours({}, 'en')).toMatch(/^9:00\sa\.m\. – 1:00\sp\.m\.$/)
    expect(formatHours({ dailyStart: '09:00', dailyEnd: '13:00' }, 'zh')).toBe('9:00 – 13:00')
  })
})

describe('calendar feed (.ics)', () => {
  it('escapes and folds text the way calendar apps expect', () => {
    expect(icsText('Games, songs; fun\\more\nnext')).toBe('Games\\, songs\\; fun\\\\more\\nnext')
    expect(foldLine('short')).toBe('short')
    const long = `SUMMARY:${'签到'.repeat(40)}`
    const folded = foldLine(long)
    expect(folded.split('\r\n ').join('')).toBe(long)
    for (const part of folded.split('\r\n')) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75)
  })

  it('lists every activity at Vancouver clock times', () => {
    const ics = buildIcs([toCalendarCamp(THEME_1)], { name: 'CRFS · Summer 2027', host: 'camp.test', now: new Date('2026-12-20T00:00:00Z') })
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(ics).toContain('X-WR-CALNAME:CRFS · Summer 2027')
    expect(ics).toContain('TZID:America/Vancouver')
    expect(ics).toContain('UID:7-2027-07-05-0@camp.test')
    expect(ics).toContain('DTSTAMP:20261220T000000Z')
    expect(ics).toContain('DTSTART;TZID=America/Vancouver:20270705T090000')
    expect(ics).toContain('SUMMARY:Drop-off (Theme 1)')
    expect(ics).toContain('LOCATION:Main hall')
    // The day with nothing planned is the whole camp day, titled with the camp's name.
    expect(ics).toContain('SUMMARY:Theme 1\r\n')
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3 + 1 + 1 + 1 + 1)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
  })
})

const GOOGLE = 'https://calendar.google.com/calendar/ical/crfs%40example.org/public/basic.ics'

const SAMPLE_ICS = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'BEGIN:VEVENT',
  'UID:gala',
  'DTSTART:20270710T020000Z', // 7 p.m. July 9 in Vancouver
  'DTEND:20270710T040000Z',
  'SUMMARY:Summer gala',
  'LOCATION:Church hall',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:holiday',
  'DTSTART;VALUE=DATE:20270802',
  'DTEND;VALUE=DATE:20270803',
  'SUMMARY:BC Day',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:old',
  'DTSTART:20260101T180000Z',
  'DTEND:20260101T190000Z',
  'SUMMARY:Long ago',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:prayer',
  'DTSTART:20270706T030000Z',
  'DTEND:20270706T040000Z',
  'RRULE:FREQ=WEEKLY;COUNT=10',
  'SUMMARY:Prayer meeting',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:prayer',
  'RECURRENCE-ID:20270713T030000Z',
  'DTSTART:20270713T020000Z',
  'DTEND:20270713T030000Z',
  'SUMMARY:Prayer meeting (early)',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n')

describe('CRFS Google Calendar', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('only accepts Google Calendar iCal addresses', () => {
    expect(isGoogleCalendarIcs(GOOGLE)).toBe(true)
    expect(isGoogleCalendarIcs(' https://calendar.google.com/calendar/ical/x/private-abc/basic.ics ')).toBe(true)
    expect(isGoogleCalendarIcs('http://calendar.google.com/calendar/ical/x/public/basic.ics')).toBe(false)
    expect(isGoogleCalendarIcs('https://evil.test/calendar/ical/x/basic.ics')).toBe(false)
    expect(isGoogleCalendarIcs('https://calendar.google.com/calendar/embed?src=x')).toBe(false)
    expect(isGoogleCalendarIcs('not a url')).toBe(false)
  })

  it('shows times in Vancouver', () => {
    expect(toVancouver(new Date('2027-07-05T16:00:00Z'))).toBe('2027-07-05T09:00')
    expect(toVancouver(new Date('2025-12-05T17:00:00Z'))).toBe('2025-12-05T09:00') // PST, before BC's permanent daylight time
  })

  it('reads events in the date range, repeating ones and their changed dates included', () => {
    const events = parseIcs(SAMPLE_ICS, '2027-06-04', '2027-07-20')
    expect(events.map((e) => [e.title, e.start])).toEqual([
      ['Prayer meeting', '2027-07-05T20:00'],
      ['Summer gala', '2027-07-09T19:00'],
      ['Prayer meeting (early)', '2027-07-12T19:00'],
      ['Prayer meeting', '2027-07-19T20:00'],
    ])
    expect(events[1]).toMatchObject({ end: '2027-07-09T21:00', place: 'Church hall', allDay: false })
    const august = parseIcs(SAMPLE_ICS, '2027-08-01', '2027-08-31')
    expect(august.find((e) => e.title === 'BC Day')).toMatchObject({ start: '2027-08-02', end: '2027-08-03', allDay: true })
    expect(parseIcs(SAMPLE_ICS, '2027-06-04', '2027-08-31', 2)).toHaveLength(2)
  })

  it('fetches the calendar, and shows nothing extra if anything goes wrong', async () => {
    const fetchMock = vi.fn(async () => new Response(SAMPLE_ICS))
    vi.stubGlobal('fetch', fetchMock)
    expect(await fetchOutsideEvents(GOOGLE, '2027-07-01', '2027-07-31')).toHaveLength(5)
    expect(fetchMock).toHaveBeenCalledWith(GOOGLE, expect.anything())

    expect(await fetchOutsideEvents('', '2027-07-01', '2027-07-31')).toEqual([])
    expect(await fetchOutsideEvents('https://evil.test/a.ics', '2027-07-01', '2027-07-31')).toEqual([])
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 404 })))
    expect(await fetchOutsideEvents(GOOGLE, '2027-07-01', '2027-07-31')).toEqual([])
    vi.stubGlobal('fetch', vi.fn(async () => new Response('garbage')))
    expect(await fetchOutsideEvents(GOOGLE, '2027-07-01', '2027-07-31')).toEqual([])
  })
})
