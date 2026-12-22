import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { getCurrentUser } from '@/auth/currentUser'
import { SiteFooter } from '@/components/SiteFooter'
import { PageHead } from '@/components/PageHead'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { fill, getSignupDictionary } from '@/i18n/signup'
import config from '@/payload.config'
import { campStarted, formatDate, formatHours, formatRange } from '@/signup/dates'
import { campsWithSpots, childrenOf, getPublishedSeason, signupWindow } from '@/signup/server'

import { SignupForm, type CampOption, type SavedKid } from './SignupForm'
import { pageMeta } from '@/i18n/titles'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  return pageMeta(locale, 'signUp')
}


export const dynamic = 'force-dynamic'

export default async function SignUpPage(props: {
  params: Promise<{ locale: string }>
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getSignupDictionary(locale)
  const { camp: initialCampId } = await props.searchParams

  const user = await getCurrentUser()
  if (!user) redirect(`/${locale}/sign-in`)

  const payload = await getPayload({ config: await config })
  const season = await getPublishedSeason(payload, locale)
  const window = signupWindow(season)

  let body: React.ReactNode
  if (window.state !== 'open') {
    const message =
      window.state === 'not_yet'
        ? fill(t.opensOn, { date: formatDate(window.opens, locale, { year: 'numeric' }) })
        : window.state === 'closed'
          ? fill(t.closed, { year: window.season.year })
          : t.opensOn.replace(' {date}', '')
    body = (
      <div className="signup-closed">
        <p className="auth-lead">{message}</p>
        <Link href={`/${locale}/account`}>{t.back}</Link>
      </div>
    )
  } else {
    const [camps, kids, settings] = await Promise.all([
      campsWithSpots(payload, window.season.id, locale),
      childrenOf(payload, user.id),
      payload.findGlobal({ slug: 'signup-settings', locale }),
    ])

    const campOptions: CampOption[] = camps.map((c) => ({
      id: c.id,
      name: c.name,
      dates: formatRange(c.startDate, c.endDate, locale),
      hours: formatHours(c, locale),
      ages:
        c.minAge != null || c.maxAge != null
          ? fill(t.agesShort, { min: c.minAge ?? '', max: c.maxAge ?? '' })
          : null,
      startDate: c.startDate,
      minAge: c.minAge ?? null,
      maxAge: c.maxAge ?? null,
      fee: c.price ?? null,
      spotsLeft: c.spotsLeft,
      started: campStarted(c.startDate),
    }))

    const saved: SavedKid[] = kids.map((c) => ({
      id: c.id,
      firstName: c.firstName,
      lastName: c.lastName,
      dateOfBirth: c.dateOfBirth,
      signedUpFor: c.signedUpFor,
      allergies: c.allergies ?? '',
      medical: c.medical ?? '',
      supportNeeds: c.supportNeeds ?? '',
    }))
    // One emergency contact for the whole form: start from the child saved most recently.
    const last = [...kids].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]?.emergencyContact

    const waiverParagraphs = (settings.waiverText ?? '')
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)

    body = (
      <SignupForm
        locale={locale}
        t={t}
        camps={campOptions}
        saved={saved}
        guardian={{ name: user.name ?? '', phone: user.phone ?? '' }}
        emergency={{ name: last?.name ?? '', relationship: last?.relationship ?? '', phone: last?.phone ?? '' }}
        waiverParagraphs={waiverParagraphs}
        initialCampId={Number(initialCampId) || undefined}
      />
    )
  }

  return (
    <>
      <SiteHeader locale={locale} path="/sign-up" />
      <main id="main" tabIndex={-1} className="signup-page">
        <PageHead title={t.title} sub={t.intro} overlap />
        <div className="wrap signup-wrap">{body}</div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
