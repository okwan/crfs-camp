import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { campsForStaff } from '@/attendance/server'
import { getCurrentUser } from '@/auth/currentUser'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { getAttendanceDictionary } from '@/i18n/attendance'
import config from '@/payload.config'
import { formatRange } from '@/signup/dates'
import { pageMeta } from '@/i18n/titles'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  return pageMeta(locale, 'attendance', { private: true })
}


export const dynamic = 'force-dynamic'

export default async function AttendanceHome(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getAttendanceDictionary(locale)

  const user = await getCurrentUser()
  if (!user) redirect(`/${locale}/sign-in`)

  const payload = await getPayload({ config: await config })
  const camps = await campsForStaff(payload, user, locale)

  return (
    <>
      <SiteHeader locale={locale} path="/attendance" />
      <main id="main" tabIndex={-1} className="account-page">
        <section className="stage stage-compact" aria-labelledby="attendance-heading">
          <div className="wrap">
            <h1 id="attendance-heading">{t.title}</h1>
            <p className="intro">
              {camps.length === 0
                ? user.role === 'parent'
                  ? t.notAllowed
                  : t.noCamps
                : t.pickCamp}
            </p>
          </div>
        </section>
        <div className="account wrap">
          {camps.length > 0 && (
            <>
              <ul className="ticket-list roll-card">
                {camps.map((c) => (
                  <li key={c.id}>
                    <Link href={`/${locale}/attendance/${c.id}`} className="mini-ticket">
                      <span className="mini-name">{c.name}</span>
                      <span className="mini-camp">
                        {formatRange(c.startDate, c.endDate, locale)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
