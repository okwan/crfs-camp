import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { campDates, canTakeAttendance, getRoster, pickDate, todayLocal } from '@/attendance/server'
import { getCurrentUser } from '@/auth/currentUser'
import { ScrollCurrentIntoView } from '@/components/ScrollCurrentIntoView'
import { PageHead } from '@/components/PageHead'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { getAttendanceDictionary } from '@/i18n/attendance'
import { fill } from '@/i18n/signup'
import config from '@/payload.config'
import { formatDate } from '@/signup/dates'

import { RollCall } from './RollCall'
import { pageMeta } from '@/i18n/titles'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  return pageMeta(locale, 'attendance', { private: true })
}


export const dynamic = 'force-dynamic'

export default async function RollCallPage(props: {
  params: Promise<{ locale: string; campId: string }>
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const { locale, campId } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getAttendanceDictionary(locale)

  const user = await getCurrentUser()
  if (!user) redirect(`/${locale}/sign-in`)

  const payload = await getPayload({ config: await config })
  const camp = await payload
    .findByID({ collection: 'camps', id: Number(campId), depth: 0, locale, overrideAccess: true })
    .catch(() => null)
  if (!camp) notFound()
  if (!canTakeAttendance(user, camp)) redirect(`/${locale}/attendance`)

  const dates = campDates(camp)
  const today = todayLocal()
  const { date: asked } = await props.searchParams
  const date = pickDate(dates, asked, today)
  const roster = await getRoster(payload, camp, date)

  return (
    <>
      <SiteHeader locale={locale} path={`/attendance/${camp.id}`} />
      <main id="main" tabIndex={-1} className="rollcall">
        <PageHead className="rollcall-head" back={{ href: `/${locale}/attendance`, label: t.backToCamps }} title={camp.name}>
            <nav className="day-tabs" aria-label={t.title}>
              {dates.map((d) => (
                <Link
                  key={d.date}
                  href={`/${locale}/attendance/${camp.id}?date=${d.date}`}
                  aria-current={d.date === date ? 'page' : undefined}
                  replace
                >
                  <span className="day-tab-num">{fill(t.day, { n: d.day })}</span>
                  <span className="day-tab-date">
                    {d.date === today
                      ? t.today
                      : formatDate(`${d.date}T19:00:00.000Z`, locale, { weekday: 'short' })}
                  </span>
                </Link>
              ))}
            </nav>
            <ScrollCurrentIntoView selector=".day-tabs [aria-current='page']" />
        </PageHead>
        <div className="wrap rollcall-body rollcall-columns">
          <div className="rollcall-main">
            <RollCall key={date} locale={locale} campId={camp.id} date={date} roster={roster} t={t} />
          </div>
          <div className="paper-panel">
            <p>{t.paperNote}</p>
            <p className="paper-links">
              <Link href={`/${locale}/attendance/${camp.id}/sheet?date=${date}`}>{t.printSheet}</Link>
              <Link href={`/${locale}/attendance/${camp.id}/paper?date=${date}`}>{t.enterSheet}</Link>
            </p>
          </div>
          <p className="rollcall-download">
            <a href={`/${locale}/attendance/${camp.id}/export`} download>
              {t.download}
            </a>
            <a href={`/${locale}/attendance/${camp.id}/export?kind=sign-ins`} download>
              {t.downloadSignIns}
            </a>
          </p>
        </div>
      </main>
    </>
  )
}
