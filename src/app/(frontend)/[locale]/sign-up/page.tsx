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
import { campsWithSpots, getPublishedSeason, signupWindow } from '@/signup/server'

import { SignupForm, type CamperOption, type CampOption } from './SignupForm'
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
    const [camps, campersRes, settings] = await Promise.all([
      campsWithSpots(payload, window.season.id, locale),
      payload.find({
        collection: 'campers',
        where: { guardian: { equals: user.id } },
        overrideAccess: true,
        sort: 'firstName',
        limit: 50,
      }),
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
      fee: c.price ?? null,
      spotsLeft: c.spotsLeft,
      started: campStarted(c.startDate),
    }))

    const camperOptions: CamperOption[] = campersRes.docs.map((c) => ({
      id: c.id,
      name: `${c.firstName} ${c.lastName}`,
      allergies: c.allergies ?? '',
      medical: c.medical ?? '',
      supportNeeds: c.supportNeeds ?? '',
      emergencyName: c.emergencyContact?.name ?? '',
      emergencyRelationship: c.emergencyContact?.relationship ?? '',
      emergencyPhone: c.emergencyContact?.phone ?? '',
    }))

    const waiverParagraphs = (settings.waiverText ?? '')
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)

    body = (
      <SignupForm
        locale={locale}
        t={t}
        camps={campOptions}
        campers={camperOptions}
        guardian={{ name: user.name ?? '', phone: user.phone ?? '' }}
        waiverParagraphs={waiverParagraphs}
        initialCampId={initialCampId}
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
