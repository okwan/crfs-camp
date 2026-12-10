import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { getCurrentUser } from '@/auth/currentUser'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { getAttendanceDictionary } from '@/i18n/attendance'
import { getDictionary } from '@/i18n/dictionaries'
import { getPhotosDictionary } from '@/i18n/photos'
import { fill, getSignupDictionary } from '@/i18n/signup'
import config from '@/payload.config'
import { formatDate, formatRange } from '@/signup/dates'
import { getPublishedSeason, signupWindow } from '@/signup/server'

export const dynamic = 'force-dynamic'

export default async function AccountPage(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getDictionary(locale)
  const s = getSignupDictionary(locale)

  const user = await getCurrentUser()
  if (!user) redirect(`/${locale}/sign-in`)

  const payload = await getPayload({ config: await config })
  const [regs, season] = await Promise.all([
    payload.find({
      collection: 'registrations',
      where: { guardian: { equals: user.id } },
      overrideAccess: true,
      depth: 1,
      locale,
      sort: '-createdAt',
      limit: 50,
    }),
    getPublishedSeason(payload, locale),
  ])
  const window = signupWindow(season)

  const firstName = user.name?.trim().split(' ')[0]
  const isStaff = user.role === 'organizer' || user.role === 'leader'

  const statusLabel = (st: string) =>
    st === 'paid' ? s.statusPaid : st === 'cancelled' ? s.statusCancelled : s.statusAwaiting

  return (
    <>
      <SiteHeader locale={locale} path="/account" />
      <main className="account wrap">
        <h1>{firstName ? t.accountTitle.replace('{name}', firstName) : t.accountWelcome}</h1>
        <p className="auth-lead">{t.accountIntro.replace('{email}', user.email)}</p>

        <section className="campers" aria-labelledby="campers-heading">
          <h2 id="campers-heading">{s.myTickets}</h2>
          {regs.docs.length === 0 ? (
            <p>{window.state === 'open' ? s.noTickets : t.campersEmpty}</p>
          ) : (
            <ul className="ticket-list">
              {regs.docs.map((r) => {
                const camp = typeof r.camp === 'object' ? r.camp : null
                const camper = typeof r.camper === 'object' ? r.camper : null
                return (
                  <li key={r.id}>
                    <Link href={`/${locale}/tickets/${r.ticketCode}`} className={`mini-ticket status-${r.status}`}>
                      <span className="mini-name">{camper ? `${camper.firstName} ${camper.lastName}` : r.ticketCode}</span>
                      <span className="mini-camp">
                        {camp ? `${camp.name} · ${formatRange(camp.startDate, camp.endDate, locale)}` : ''}
                      </span>
                      <span className="mini-status">{statusLabel(r.status)}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
          {window.state === 'open' && (
            <Link className="btn btn-primary btn-inline" href={`/${locale}/sign-up`}>
              {s.signUpCta}
            </Link>
          )}
          {window.state === 'not_yet' && (
            <p className="hint">{fill(s.opensOn, { date: formatDate(window.opens, locale, { year: 'numeric' }) })}</p>
          )}
        </section>

        {(isStaff || regs.docs.some((r) => r.status !== 'cancelled')) && (
          <p className="account-actions">
            {isStaff && (
              <Link className="btn btn-primary btn-inline" href={`/${locale}/attendance`}>
                {getAttendanceDictionary(locale).takeAttendance}
              </Link>
            )}
            <Link className="btn btn-quiet btn-inline" href={`/${locale}/photos`}>
              {getPhotosDictionary(locale).title}
            </Link>
          </p>
        )}

        {isStaff && (
          <p className="staff-note">
            {t.staffNote} <Link href="/admin">{t.openCms}</Link>
          </p>
        )}

        <form action="/auth/sign-out" method="post">
          <input type="hidden" name="locale" value={locale} />
          <button type="submit" className="btn btn-quiet">
            {t.signOut}
          </button>
        </form>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
