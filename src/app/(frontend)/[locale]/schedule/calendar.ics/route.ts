import { getPayload } from 'payload'

import { isLocale } from '@/i18n/config'
import { getScheduleDictionary } from '@/i18n/schedule'
import config from '@/payload.config'
import { buildIcs } from '@/schedule/ics'
import { seasonCalendar } from '@/schedule/season'
import { getPublishedSeason } from '@/signup/server'

export const dynamic = 'force-dynamic'

/**
 * The camp schedule as a calendar feed. "Add to Google Calendar" on the schedule page subscribes
 * to this, so changes made in the CMS reach families' calendars (Google checks every few hours).
 */
export async function GET(req: Request, ctx: { params: Promise<{ locale: string }> }) {
  const { locale } = await ctx.params
  if (!isLocale(locale)) return new Response('Not found.', { status: 404 })
  const payload = await getPayload({ config: await config })
  const season = await getPublishedSeason(payload, locale)
  const camps = season ? await seasonCalendar(payload, season.id, locale) : []
  const t = getScheduleDictionary(locale)
  const body = buildIcs(camps, {
    name: season ? `CRFS · ${season.name}` : t.feedName,
    host: new URL(req.url).hostname,
  })
  return new Response(body, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `inline; filename="crfs-camp-${locale}.ics"`,
      'Cache-Control': 'public, max-age=600',
    },
  })
}
