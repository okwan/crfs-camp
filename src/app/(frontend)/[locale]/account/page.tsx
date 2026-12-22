import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { todayLocal } from '@/attendance/server'
import { getCurrentUser } from '@/auth/currentUser'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { TicketList } from '@/components/TicketList'
import { isLocale } from '@/i18n/config'
import { getAttendanceDictionary } from '@/i18n/attendance'
import { getDictionary } from '@/i18n/dictionaries'
import { getPhotosDictionary } from '@/i18n/photos'
import { getProfileDictionary } from '@/i18n/profile'
import { getScheduleDictionary } from '@/i18n/schedule'
import { fill, getSignupDictionary } from '@/i18n/signup'
import { getStarDictionary } from '@/i18n/star'
import config from '@/payload.config'
import { formatDate } from '@/signup/dates'
import { money } from '@/signup/form'
import { amountDue } from '@/signup/orders'
import { getPublishedSeason, signupWindow } from '@/signup/server'
import { PlayButton } from '@/star/play/PlayButton'
import { KidThumb } from '@/star/KidThumb'
import { getUnlockDays, lockedLabels, profileLook } from '@/star/profile'
import { StarCard, choicesOf } from '@/star/StarCard'
import { pageMeta } from '@/i18n/titles'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  return pageMeta(locale, 'account', { private: true })
}


export const dynamic = 'force-dynamic'

export default async function AccountPage(props: {
  params: Promise<{ locale: string }>
  searchParams?: Promise<{ notice?: string }>
}) {
  const { locale } = await props.params
  const notice = (await props.searchParams)?.notice
  if (!isLocale(locale)) notFound()
  const t = getDictionary(locale)
  const s = getSignupDictionary(locale)

  const user = await getCurrentUser()
  if (!user) redirect(`/${locale}/sign-in`)

  const payload = await getPayload({ config: await config })
  const st = getStarDictionary(locale)
  const pr = getProfileDictionary(locale)
  const [regs, season, stars, kids] = await Promise.all([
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
    payload.find({
      collection: 'stars',
      where: { guardian: { equals: user.id } },
      overrideAccess: true,
      depth: 0,
      sort: '-updatedAt',
      limit: 6,
    }),
    payload.find({
      collection: 'campers',
      where: { guardian: { equals: user.id } },
      overrideAccess: true,
      depth: 0,
      sort: 'firstName',
      limit: 20,
      select: { firstName: true, avatar: true },
    }),
  ])
  const window = signupWindow(season)
  // Dances still locked stay locked when a child plays with their star.
  const unlockDays = kids.docs.some((k) => k.avatar) ? await getUnlockDays(payload) : []
  const today = todayLocal()

  const firstName = user.name?.trim().split(' ')[0]
  const isStaff = user.role === 'organizer' || user.role === 'leader'

  // Sign-ups sent on one form and still waiting for their one payment.
  const waiting = regs.docs.filter((r) => r.orderCode && r.status === 'awaiting_payment')
  const due = [...new Set(waiting.map((r) => r.orderCode!))]
    .map((code) => waiting.filter((r) => r.orderCode === code))
    .filter((group) => group.length > 1)
    .map((group) => ({ code: group[0].orderCode!, n: group.length, fee: amountDue(group) }))

  return (
    <>
      <SiteHeader locale={locale} path="/account" />
      <main id="main" tabIndex={-1} className="account-page">
        <section className="stage stage-compact" aria-labelledby="account-heading">
          <div className="wrap">
            <h1 id="account-heading">
              {firstName ? t.accountTitle.replace('{name}', firstName) : t.accountWelcome}
            </h1>
            <p className="intro">{t.accountIntro.replace('{email}', user.email)}</p>
            {/* After "Sign in with Google" on the CMS login page by someone who isn't staff. */}
            {notice === 'no-admin' && !isStaff && (
              <p className="form-error" role="status">
                {t.noCmsAccess}
              </p>
            )}
            <nav className="account-shortcuts" aria-label={t.myAccount}>
              {isStaff && (
                <Link href={`/${locale}/attendance`}>
                  {getAttendanceDictionary(locale).takeAttendance}
                </Link>
              )}
              <Link href={`/${locale}/schedule`}>{getScheduleDictionary(locale).nav}</Link>
              <Link href={`/${locale}/photos`}>{getPhotosDictionary(locale).title}</Link>
              <Link href={`/${locale}/star/build`}>{st.play}</Link>
              {isStaff && <Link href="/admin">{t.openCms}</Link>}
            </nav>
          </div>
        </section>
        <div className="account wrap">
          <section className="campers" aria-labelledby="campers-heading">
            <h2 id="campers-heading">{s.myTickets}</h2>
            {regs.docs.length === 0 ? (
              <p>{window.state === 'open' ? s.noTickets : t.campersEmpty}</p>
            ) : (
              <>
                {due.map((o) => (
                  <p key={o.code} className="order-due">
                    <span>{fill(o.fee != null ? s.orderDue : s.orderDueNoFee, { fee: o.fee != null ? money(o.fee) : '', n: o.n })}</span>{' '}
                    <Link href={`/${locale}/payments/${o.code}`}>{s.orderDueLink}</Link>
                  </p>
                ))}
                <TicketList regs={regs.docs} locale={locale} t={s} />
              </>
            )}
            {window.state === 'open' && (
              <Link className="btn btn-primary btn-inline" href={`/${locale}/sign-up`}>
                {s.signUpCta}
              </Link>
            )}
            {window.state === 'not_yet' && (
              <p className="hint">
                {fill(s.opensOn, { date: formatDate(window.opens, locale, { year: 'numeric' }) })}
              </p>
            )}
          </section>

          {kids.docs.length > 0 && (
            <section className="account-kids" aria-labelledby="kids-heading">
              <h2 id="kids-heading">{pr.sectionTitle}</h2>
              <p className="hint">{pr.sectionIntro}</p>
              <ul className="kid-list">
                {kids.docs.map((k) => {
                  const look = profileLook(k)
                  return (
                    <li key={k.id}>
                      <Link href={`/${locale}/account/kids/${k.id}`} className="kid-card">
                        {k.avatar ? (
                          <KidThumb look={look} crop="extra" px={160} className="kid-card-photo" />
                        ) : (
                          // No star yet: no 3D to draw, just a prompt to make one.
                          <span className="kid-card-photo kid-card-empty" aria-hidden="true">
                            ★
                          </span>
                        )}
                        <span className="kid-card-name">{look.creatorName}</span>
                        <span className="kid-card-sub">{k.avatar ? pr.openProfile : fill(pr.makeStar, { name: look.creatorName })}</span>
                      </Link>
                      {k.avatar && (
                        <PlayButton
                          className="play-pill"
                          label={st.playShort}
                          name={look.creatorName}
                          look={look}
                          locale={locale}
                          t={st}
                          locked={lockedLabels(k, unlockDays, today, locale, pr.locked)}
                        />
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {stars.docs.length > 0 && (
            <section className="account-stars" aria-labelledby="stars-heading">
              <h2 id="stars-heading">{st.yourStars}</h2>
              <ul className="star-grid">
                {stars.docs.map((s) => (
                  <li key={s.id}>
                    <StarCard star={s} t={st} href={`/${locale}/star/${s.id}`} locale={locale} canSave />
                    <PlayButton
                      className="play-pill"
                      label={st.playShort}
                      name={s.starName}
                      look={choicesOf(s)}
                      locale={locale}
                      t={st}
                    />
                    <p className={`star-status status-${s.status}`}>
                      {s.status === 'approved'
                        ? st.statusApproved
                        : s.status === 'submitted'
                          ? st.statusSubmitted
                          : s.status === 'rejected'
                            ? st.statusRejected
                            : st.statusDraft}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {isStaff && <p className="staff-note">{t.staffNote}</p>}

          <form action="/auth/sign-out" method="post">
            <input type="hidden" name="locale" value={locale} />
            <button type="submit" className="btn btn-quiet">
              {t.signOut}
            </button>
          </form>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
