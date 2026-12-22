import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { hasRole } from '@/access/roles'
import { getCurrentUser } from '@/auth/currentUser'
import { PageHead } from '@/components/PageHead'
import { PayBox } from '@/components/PayBox'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { TicketList } from '@/components/TicketList'
import { isLocale } from '@/i18n/config'
import { fill, getSignupDictionary } from '@/i18n/signup'
import { pageMeta } from '@/i18n/titles'
import config from '@/payload.config'
import { amountDue, orderSignups } from '@/signup/orders'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  return pageMeta(locale, 'payment', { private: true })
}

export const dynamic = 'force-dynamic'

/** Everything a family signed up for on one form, and the one e-transfer that pays for it. */
export default async function PaymentPage(props: {
  params: Promise<{ locale: string; code: string }>
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const { locale, code } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getSignupDictionary(locale)
  const { new: isNew } = await props.searchParams

  const user = await getCurrentUser()
  if (!user) redirect(`/${locale}/sign-in`)

  const payload = await getPayload({ config: await config })
  const all = await orderSignups(payload, code, locale)
  const regs = hasRole(user, 'organizer')
    ? all
    : all.filter((r) => (typeof r.guardian === 'object' ? r.guardian.id : r.guardian) === user.id)
  if (regs.length === 0) notFound()

  const waiting = regs.filter((r) => r.status === 'awaiting_payment')
  const settings = await payload.findGlobal({ slug: 'signup-settings', locale })

  return (
    <>
      <SiteHeader locale={locale} path={`/payments/${code}`} />
      <main id="main" tabIndex={-1}>
        <PageHead title={t.orderTitle} sub={isNew && waiting.length > 0 ? t.orderNew : undefined} back={{ href: `/${locale}/account`, label: t.back }} />
        <div className="wrap ticket-details">
          {waiting.length > 0 && (
            <PayBox t={t} title={waiting.length > 1 ? t.orderPayTitle : t.payTitle} amount={amountDue(regs)} reference={code} settings={settings}>
              {waiting.length > 1 && <p className="hint">{fill(t.orderCovers, { n: waiting.length })}</p>}
            </PayBox>
          )}
          {waiting.length === 0 && regs.some((r) => r.status === 'paid') && <p className="paid-note">{t.paidNote}</p>}
          <h2>{t.myTickets}</h2>
          <TicketList regs={regs} locale={locale} t={t} />
          <p>
            <Link href={`/${locale}/account`}>{t.back}</Link>
          </p>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
