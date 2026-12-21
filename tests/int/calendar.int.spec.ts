import { describe, expect, it } from 'vitest'

import { GET as calendarFeed } from '@/app/(frontend)/[locale]/schedule/calendar.ics/route'
import { seasonCalendar } from '@/schedule/season'

import { seededCamp, testPayload } from './helpers'

const feed = (locale: string) =>
  calendarFeed(new Request(`http://localhost:3000/${locale}/schedule/calendar.ics`), {
    params: Promise.resolve({ locale }),
  })

describe('camp calendar', () => {
  it('has the four weekly themes, Monday to Friday, 9 a.m. to 1 p.m.', async () => {
    const payload = await testPayload()
    const theme = await seededCamp('Theme 1')
    const camps = await seasonCalendar(payload, Number(typeof theme.season === 'object' ? theme.season.id : theme.season), 'en')
    expect(camps.map((c) => [c.name, c.firstDay, c.lastDay, c.start, c.end])).toEqual([
      ['Theme 1', '2027-07-05', '2027-07-09', '09:00', '13:00'],
      ['Theme 2', '2027-07-12', '2027-07-16', '09:00', '13:00'],
      ['Theme 3', '2027-07-19', '2027-07-23', '09:00', '13:00'],
      ['Theme 4', '2027-07-26', '2027-07-30', '09:00', '13:00'],
    ])
    for (const c of camps) expect(c.days.every((d) => d.items.at(-1)!.start < '13:00')).toBe(true)
  })

  it('serves a calendar feed in each language', async () => {
    const en = await feed('en')
    expect(en.headers.get('content-type')).toContain('text/calendar')
    const body = await en.text()
    expect(body).toContain('X-WR-CALNAME:CRFS · Summer 2027')
    expect(body).toContain('UID:')
    expect(body).toContain('@localhost')
    expect(body).toContain('SUMMARY:Drop-off and name tags (Theme 1)')

    const zh = await (await feed('zh')).text()
    expect(zh).toContain('SUMMARY:签到、领取名牌 (主题一)')
    expect((await feed('fr')).status).toBe(404)
  })

  it('only takes a Google Calendar address for CRFS’s own events', async () => {
    const payload = await testPayload()
    await expect(
      payload.updateGlobal({
        slug: 'site-settings',
        data: { calendar: { googleCalendarIcs: 'https://evil.test/x.ics' } },
        overrideAccess: true,
      }),
    ).rejects.toThrow()
    const ok = 'https://calendar.google.com/calendar/ical/crfs%40example.org/public/basic.ics'
    const saved = await payload.updateGlobal({ slug: 'site-settings', data: { calendar: { googleCalendarIcs: ok } }, overrideAccess: true })
    expect(saved.calendar?.googleCalendarIcs).toBe(ok)
    await payload.updateGlobal({ slug: 'site-settings', data: { calendar: { googleCalendarIcs: '' } }, overrideAccess: true })
  })

  it('checks daily hours are clock times', async () => {
    const payload = await testPayload()
    const camp = await seededCamp('Theme 2')
    await expect(
      payload.update({ collection: 'camps', id: camp.id, data: { dailyStart: '9am' }, overrideAccess: true }),
    ).rejects.toThrow()
  })
})
