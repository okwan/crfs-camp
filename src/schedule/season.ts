import type { Payload } from 'payload'

import type { Locale } from '../i18n/config'
import { toCalendarCamp } from './calendar'

/** The published season's camps, ready for the calendar and the .ics feed. */
export async function seasonCalendar(payload: Payload, seasonId: number, locale: Locale) {
  const camps = await payload.find({
    collection: 'camps',
    where: { season: { equals: seasonId } },
    sort: 'startDate',
    limit: 50,
    depth: 0,
    locale,
  })
  return camps.docs.map(toCalendarCamp)
}
