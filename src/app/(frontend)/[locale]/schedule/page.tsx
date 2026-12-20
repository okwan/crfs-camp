import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { ScheduleCalendar } from '@/components/schedule/ScheduleCalendar'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { UpdatesList } from '@/components/UpdatesList'
import { isLocale } from '@/i18n/config'
import { getScheduleDictionary } from '@/i18n/schedule'
import config from '@/payload.config'
import { addDays } from '@/schedule/calendar'
import { fetchOutsideEvents } from '@/schedule/googleCalendar'
import { seasonCalendar } from '@/schedule/season'
import { formatHours, formatRange } from '@/signup/dates'
import { getPublishedSeason } from '@/signup/server'

export const dynamic = 'force-dynamic'

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await props.params
  return { title: isLocale(locale) ? getScheduleDictionary(locale).title : undefined }
}

export default async function SchedulePage(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getScheduleDictionary(locale)

  const payload = await getPayload({ config: await config })
  const season = await getPublishedSeason(payload, locale)
  const [camps, updates, settings] = season
    ? await Promise.all([
        seasonCalendar(payload, season.id, locale),
        payload.find({
          collection: 'updates',
          where: { season: { equals: season.id } },
          sort: '-createdAt',
          limit: 10,
          depth: 1,
          locale,
        }),
        payload.findGlobal({ slug: 'site-settings', depth: 0 }),
      ])
    : [[], null, null]

  // Open on the camp summer (the first camp day), not today. CRFS's own Google Calendar events
  // are read for the summer and a month either side.
  const first = camps[0]?.firstDay
  const last = camps.reduce((max, c) => (c.lastDay > max ? c.lastDay : max), first ?? '')
  const outside = first
    ? await fetchOutsideEvents(
        settings?.calendar?.googleCalendarIcs,
        addDays(first, -31),
        addDays(last, 31),
      )
    : []

  const hoursOf = (c: (typeof camps)[number]) =>
    formatHours({ dailyStart: c.start, dailyEnd: c.end }, locale)

  return (
    <>
      <SiteHeader locale={locale} path="/schedule" />
      <main id="main" tabIndex={-1} className="schedule-page">
        <section className="stage stage-compact" aria-labelledby="schedule-heading">
          <div className="wrap">
            <h1 id="schedule-heading">{t.title}</h1>
            <p className="intro">{t.intro}</p>
          </div>
        </section>

        <div className="wrap schedule-body">
          {!season ? (
            <p className="lead">{t.noSeason}</p>
          ) : (
            <>
              {camps.length > 0 ? (
                <section className="calendar-section" aria-labelledby="calendar-heading">
                  <h2 id="calendar-heading">{t.calendarHeading}</h2>
                  <p className="hint">{t.calendarIntro}</p>
                  <ScheduleCalendar
                    locale={locale}
                    initialDate={first!}
                    outside={outside}
                    camps={camps.map((c) => ({
                      ...c,
                      dates: formatRange(
                        `${c.firstDay}T19:00:00Z`,
                        `${c.lastDay}T19:00:00Z`,
                        locale,
                      ),
                      hours: hoursOf(c),
                    }))}
                    labels={{
                      allWeeks: t.allWeeks,
                      month: t.month,
                      week: t.week,
                      list: t.list,
                      today: t.today,
                      noEvents: t.noEvents,
                      crfsEvents: t.crfsEvents,
                      addGoogle: t.addGoogle,
                      addOther: t.addOther,
                      subscribeHint: t.subscribeHint,
                      hours: t.hours,
                      day: t.day,
                    }}
                  />
                </section>
              ) : (
                <p className="hint">{t.comingSoon}</p>
              )}

              <section className="updates" aria-labelledby="updates-heading">
                <h2 id="updates-heading">{t.updates}</h2>
                {updates && updates.docs.length > 0 ? (
                  <UpdatesList updates={updates.docs} locale={locale} showCamps />
                ) : (
                  <p className="hint">{t.noUpdates}</p>
                )}
              </section>
            </>
          )}
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
