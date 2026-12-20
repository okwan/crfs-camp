import { activityEvents, type CalendarCamp } from './calendar'

/**
 * An iCalendar (.ics) feed of the camp schedule. Families (and CRFS's own Google Calendar) can
 * subscribe to it, so their calendar app follows any change made in the CMS.
 */

// Vancouver's time zone rules, so calendar apps place 09:00 at 9 a.m. in Richmond: Pacific time
// with daylight saving until March 8, 2026, when BC moved to permanent daylight time (UTC-7).
const VTIMEZONE = [
  'BEGIN:VTIMEZONE',
  'TZID:America/Vancouver',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:-0800',
  'TZOFFSETTO:-0700',
  'TZNAME:PDT',
  'DTSTART:19700308T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU;UNTIL=20260308T100000Z',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:-0700',
  'TZOFFSETTO:-0800',
  'TZNAME:PST',
  'DTSTART:19701101T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU;UNTIL=20251102T090000Z',
  'END:STANDARD',
  'END:VTIMEZONE',
]

/** Escapes text for an iCalendar value. */
export const icsText = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

/** Folds a line to 75 bytes, as the format asks, without splitting a character. */
export function foldLine(line: string): string {
  const bytes = (s: string) => new TextEncoder().encode(s).length
  if (bytes(line) <= 75) return line
  const parts: string[] = []
  let current = ''
  for (const ch of line) {
    const limit = parts.length === 0 ? 75 : 74 // continuation lines start with a space
    if (bytes(current + ch) > limit) {
      parts.push(current)
      current = ch
    } else current += ch
  }
  parts.push(current)
  return parts.join('\r\n ')
}

/** '2027-07-05T09:00' → '20270705T090000' */
const icsLocal = (local: string) => `${local.replace(/[-:]/g, '')}00`

const icsStamp = (d: Date) => `${d.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`

export function buildIcs(
  camps: CalendarCamp[],
  opts: { name: string; host: string; now?: Date },
): string {
  const stamp = icsStamp(opts.now ?? new Date())
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CRFS//Summer camp schedule//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${icsText(opts.name)}`,
    'X-WR-TIMEZONE:America/Vancouver',
    'REFRESH-INTERVAL;VALUE=DURATION:PT12H',
    'X-PUBLISHED-TTL:PT12H',
    ...VTIMEZONE,
  ]
  for (const camp of camps) {
    for (const e of activityEvents(camp)) {
      lines.push(
        'BEGIN:VEVENT',
        `UID:${e.id}@${opts.host}`,
        `DTSTAMP:${stamp}`,
        `DTSTART;TZID=America/Vancouver:${icsLocal(e.start)}`,
        `DTEND;TZID=America/Vancouver:${icsLocal(e.end)}`,
        `SUMMARY:${icsText(e.kind === 'activity' ? `${e.title} (${camp.name})` : e.title)}`,
      )
      if (e.place) lines.push(`LOCATION:${icsText(e.place)}`)
      lines.push('END:VEVENT')
    }
  }
  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}
