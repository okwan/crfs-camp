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
      <main className="account wrap">
        <h1>{t.title}</h1>
        {camps.length === 0 ? (
          <p className="auth-lead">{user.role === 'parent' ? t.notAllowed : t.noCamps}</p>
        ) : (
          <>
            <p className="auth-lead">{t.pickCamp}</p>
            <ul className="ticket-list">
              {camps.map((c) => (
                <li key={c.id}>
                  <Link href={`/${locale}/attendance/${c.id}`} className="mini-ticket">
                    <span className="mini-name">{c.name}</span>
                    <span className="mini-camp">{formatRange(c.startDate, c.endDate, locale)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
