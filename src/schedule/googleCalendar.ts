import ICAL from 'ical.js'

import { TZ } from '../signup/dates'

/**
 * Reads CRFS's own public Google Calendar (its "Public address in iCal format", pasted in the CMS
 * under Contact and donations → Schedule calendar) so its events show on the camp calendar.
 * Only Google Calendar addresses are fetched, so the setting can't be used to reach other servers.
 */

export const isGoogleCalendarIcs = (value: string) => {
  try {
    const url = new URL(value.trim())
    return (
      url.protocol === 'https:' &&
      url.hostname === 'calendar.google.com' &&
      url.pathname.startsWith('/calendar/ical/') &&
      url.pathname.endsWith('.ics')
    )
  } catch {
    return false
  }
}

export type OutsideEvent = {
  id: string
  title: string
  /** 'YYYY-MM-DD' for all-day events, otherwise a Vancouver clock time 'YYYY-MM-DDTHH:mm'. */
  start: string
  end: string | null
  allDay: boolean
  place: string | null
}

const vancouver = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** A moment as a Vancouver clock time, 'YYYY-MM-DDTHH:mm'. */
export const toVancouver = (d: Date) => {
  const p = Object.fromEntries(vancouver.formatToParts(d).map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}

const dateOnly = (t: ICAL.Time) => t.toString().slice(0, 10)

/** The events of an .ics file that touch [from, to] (YYYY-MM-DD), repeating events included. */
export function parseIcs(text: string, from: string, to: string, max = 300): OutsideEvent[] {
  const root = new ICAL.Component(ICAL.parse(text))
  for (const tz of root.getAllSubcomponents('vtimezone')) {
    ICAL.TimezoneService.register(new ICAL.Timezone(tz))
  }
  const fromTime = ICAL.Time.fromDateString(from)
  const toTime = ICAL.Time.fromDateString(to)
  toTime.adjust(1, 0, 0, 0)
  const out: OutsideEvent[] = []

  const add = (
    uid: string,
    title: string,
    place: string | null,
    start: ICAL.Time,
    end: ICAL.Time | null,
  ) => {
    if (start.compare(toTime) >= 0) return
    if ((end ?? start).compare(fromTime) < 0) return
    const allDay = start.isDate
    out.push({
      id: `${uid}-${start.toString()}`,
      title,
      start: allDay ? dateOnly(start) : toVancouver(start.toJSDate()),
      end: end ? (allDay ? dateOnly(end) : toVancouver(end.toJSDate())) : null,
      allDay,
      place,
    })
  }

  const events = root.getAllSubcomponents('vevent').map((v) => new ICAL.Event(v))
  // Changed single dates of a repeating event come as their own VEVENT with RECURRENCE-ID.
  const exceptions = events.filter((e) => e.isRecurrenceException())
  for (const event of events) {
    if (event.isRecurrenceException()) continue
    for (const ex of exceptions) if (ex.uid === event.uid) event.relateException(ex)
    const title = event.summary || ''
    const place = event.location || null
    if (!event.isRecurring()) {
      add(event.uid, title, place, event.startDate, event.endDate)
    } else {
      const it = event.iterator()
      for (let next = it.next(), n = 0; next && n < 1000; next = it.next(), n++) {
        if (next.compare(toTime) >= 0) break
        const details = event.getOccurrenceDetails(next)
        add(
          event.uid,
          details.item.summary || title,
          details.item.location || place,
          details.startDate,
          details.endDate,
        )
      }
    }
    if (out.length >= max) break
  }
  return out.slice(0, max).sort((a, b) => a.start.localeCompare(b.start))
}

/** Fetches and reads the calendar, cached for 10 minutes. Any problem just means no extra events. */
export async function fetchOutsideEvents(url: string | null | undefined, from: string, to: string) {
  if (!url || !isGoogleCalendarIcs(url)) return []
  try {
    const res = await fetch(url.trim(), {
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(5000),
    } as RequestInit)
    if (!res.ok) return []
    return parseIcs(await res.text(), from, to)
  } catch {
    return []
  }
}
