import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { hasRole } from '@/access/roles'
import { campDates, canTakeAttendance, todayLocal } from '@/attendance/server'
import { getCurrentUser } from '@/auth/currentUser'
import { PageHead } from '@/components/PageHead'
import { SiteHeader } from '@/components/SiteHeader'
import { getAttendanceDictionary } from '@/i18n/attendance'
import { isLocale } from '@/i18n/config'
import { fill } from '@/i18n/signup'
import config from '@/payload.config'
import type { Camp, Camper } from '@/payload-types'
import { formatRange } from '@/signup/dates'

import { CheckInButtons } from './CheckInButtons'
import { pageMeta } from '@/i18n/titles'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  return pageMeta(locale, 'checkIn', { private: true })
}


export const dynamic = 'force-dynamic'

/** Where a camper's ticket QR code leads. Leaders check the camper in; everyone else is told to show it to a leader. */
export default async function CheckInPage(props: { params: Promise<{ locale: string; code: string }> }) {
  const { locale, code } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getAttendanceDictionary(locale)
  const user = await getCurrentUser()

  const shell = (body: React.ReactNode) => (
    <>
      <SiteHeader locale={locale} path={`/check-in/${code}`} />
      <main id="main" tabIndex={-1}>
        <PageHead title={t.checkInTitle} overlap />
        <div className="checkin wrap">{body}</div>
      </main>
    </>
  )

  if (!user) {
    return shell(
      <div className="checkin-card">
        <p className="auth-lead">{t.showLeader}</p>
        <p className="hint">{t.leaderSignIn}</p>
        <Link className="btn btn-primary checkin-signin" href={`/${locale}/sign-in`}>
          {t.signIn}
        </Link>
      </div>,
    )
  }

  const payload = await getPayload({ config: await config })
  const found = await payload.find({
    collection: 'registrations',
    where: { ticketCode: { equals: decodeURIComponent(code) } },
    depth: 1,
    limit: 1,
    locale,
    overrideAccess: true,
  })
  const reg = found.docs[0]
  if (!reg || typeof reg.camp !== 'object' || typeof reg.camper !== 'object') notFound()
  const camp = reg.camp as Camp
  const camper = reg.camper as Camper

  if (!canTakeAttendance(user, camp)) {
    const owner = (typeof reg.guardian === 'object' ? reg.guardian.id : reg.guardian) === user.id
    // Families (and anyone else) learn nothing about the camper here.
    return shell(
      <>
        <p className="auth-lead">{hasRole(user, 'leader') ? t.wrongLeader : t.showLeader}</p>
        {owner && (
          <p>
            <Link href={`/${locale}/tickets/${reg.ticketCode}`}>{reg.ticketCode}</Link>
          </p>
        )}
      </>,
    )
  }

  const today = todayLocal()
  const day = campDates(camp).find((d) => d.date === today)
  const mark = day
    ? (
        await payload.find({
          collection: 'attendance',
          where: { and: [{ registration: { equals: reg.id } }, { date: { equals: today } }] },
          limit: 1,
          depth: 0,
          overrideAccess: true,
        })
      ).docs[0]
    : undefined

  const flags = [
    camper.allergies && [t.allergies, camper.allergies],
    camper.medical && [t.medical, camper.medical],
    camper.supportNeeds && [t.support, camper.supportNeeds],
  ].filter(Boolean) as [string, string][]

  return shell(
    <div className="checkin-card">
      <p className="checkin-camp">
        {camp.name}
        {day && ` · ${fill(t.day, { n: day.day })}`}
      </p>
      <p className="checkin-name">
        {camper.firstName} {camper.lastName}
      </p>

      {reg.status === 'cancelled' && <p className="checkin-warn">{t.cancelledReg}</p>}
      {reg.status !== 'cancelled' && day && <p className="checkin-note">{t.checkInPaper}</p>}
      {reg.status === 'awaiting_payment' && <p className="checkin-note">{t.unpaid}</p>}
      {!reg.consent?.photos && <p className="checkin-note">{t.noPhotos}</p>}
      {flags.length > 0 && (
        <dl className="checkin-flags">
          {flags.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}

      {reg.status !== 'cancelled' &&
        (day ? (
          <CheckInButtons registrationId={reg.id} date={today} initial={mark?.status ?? null} t={t} />
        ) : (
          <p className="checkin-note">
            {fill(t.noCampToday, { camp: camp.name, dates: formatRange(camp.startDate, camp.endDate, locale) })}
          </p>
        ))}

      <p>
        <Link href={`/${locale}/attendance/${camp.id}`}>{t.openRollCall}</Link>
      </p>
    </div>,
  )
}
