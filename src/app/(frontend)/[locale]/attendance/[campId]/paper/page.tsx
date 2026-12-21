import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { campDates, canTakeAttendance, getRoster, pickDate, todayLocal } from '@/attendance/server'
import { getCurrentUser } from '@/auth/currentUser'
import { PageHead } from '@/components/PageHead'
import { ScrollCurrentIntoView } from '@/components/ScrollCurrentIntoView'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { getAttendanceDictionary } from '@/i18n/attendance'
import { fill } from '@/i18n/signup'
import { pageMeta } from '@/i18n/titles'
import config from '@/payload.config'
import { formatDate } from '@/signup/dates'

import { PaperForm } from './PaperForm'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  return pageMeta(locale, 'attendance', { private: true })
}

export const dynamic = 'force-dynamic'

/** Where a leader copies one day's signed paper sheet into the site, after drop-off or pick-up. */
export default async function PaperEntryPage(props: {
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
  const base = `/${locale}/attendance/${camp.id}`

  return (
    <>
      <SiteHeader locale={locale} path={`/attendance/${camp.id}`} />
      <main id="main" tabIndex={-1} className="rollcall">
        <PageHead
          className="rollcall-head"
          back={{ href: `${base}?date=${date}`, label: camp.name }}
          title={t.enterTitle}
        >
          <nav className="day-tabs" aria-label={t.enterTitle}>
            {dates.map((d) => (
              <Link
                key={d.date}
                href={`${base}/paper?date=${d.date}`}
                aria-current={d.date === date ? 'page' : undefined}
                replace
              >
                <span className="day-tab-num">{fill(t.day, { n: d.day })}</span>
                <span className="day-tab-date">
                  {d.date === today ? t.today : formatDate(`${d.date}T19:00:00.000Z`, locale, { weekday: 'short' })}
                </span>
              </Link>
            ))}
          </nav>
          <ScrollCurrentIntoView selector=".day-tabs [aria-current='page']" />
        </PageHead>
        <div className="wrap rollcall-body">
          <p className="paper-help">{t.enterHelp}</p>
          {roster.length === 0 ? (
            <p className="auth-lead">{t.nobody}</p>
          ) : (
            <PaperForm
              key={date}
              campId={camp.id}
              date={date}
              t={t}
              rows={roster.map((r) => ({
                registrationId: r.registrationId,
                name: r.name,
                guardianName: r.guardianName,
                dropOffTime: r.dropOffTime,
                dropOffBy: r.dropOffBy,
                pickUpTime: r.pickUpTime,
                pickUpBy: r.pickUpBy,
              }))}
            />
          )}
        </div>
      </main>
    </>
  )
}
