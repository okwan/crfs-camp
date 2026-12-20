import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { getCurrentUser } from '@/auth/currentUser'
import { hasRole } from '@/access/roles'
import { CopyButton } from '@/components/CopyButton'
import { UpdatesList } from '@/components/UpdatesList'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { getScheduleDictionary } from '@/i18n/schedule'
import { fill, getSignupDictionary } from '@/i18n/signup'
import config from '@/payload.config'
import { daysUntil, formatDate, formatHours, formatRange } from '@/signup/dates'

import { checkInQr } from '@/attendance/checkin'

import { cancelRegistration } from './actions'
import { pageMeta } from '@/i18n/titles'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  return pageMeta(locale, 'ticket', { private: true })
}


export const dynamic = 'force-dynamic'

export default async function TicketPage(props: {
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
  const found = await payload.find({
    collection: 'registrations',
    where: { ticketCode: { equals: code } },
    overrideAccess: true,
    depth: 1,
    locale,
    limit: 1,
  })
  const reg = found.docs[0]
  const ownsIt =
    reg && (hasRole(user, 'organizer') || (typeof reg.guardian === 'object' ? reg.guardian.id : reg.guardian) === user.id)
  if (!reg || !ownsIt || typeof reg.camp !== 'object' || typeof reg.camper !== 'object') notFound()

  const camp = reg.camp
  const camper = reg.camper
  const settings = await payload.findGlobal({ slug: 'signup-settings', locale })
  const days = daysUntil(camp.startDate)
  const status = reg.status
  const statusLabel =
    status === 'paid' ? t.statusPaid : status === 'cancelled' ? t.statusCancelled : t.statusAwaiting
  const canCancel = status !== 'cancelled' && days > 0

  const qr = status !== 'cancelled' ? await checkInQr(locale, code) : null

  const st = getScheduleDictionary(locale)
  const seasonId = typeof camp.season === 'object' ? camp.season.id : camp.season
  const seasonUpdates = await payload.find({
    collection: 'updates',
    where: { season: { equals: seasonId } },
    sort: '-createdAt',
    limit: 20,
    depth: 0,
    locale,
  })
  const campUpdates = seasonUpdates.docs
    .filter((u) => !u.camps?.length || u.camps.some((c) => (typeof c === 'object' ? c.id : c) === camp.id))
    .slice(0, 3)

  return (
    <>
      <SiteHeader locale={locale} path={`/tickets/${code}`} />
      <main id="main" tabIndex={-1} className="ticket-page">
        <section className="stage stage-compact">
          <div className="ticket-page-inner">
            {isNew && status !== 'cancelled' && (
              <p className="ticket-flash" role="status">
                {t.ticketNew}
              </p>
            )}
            <div className={`ticket ticket-big${status === 'cancelled' ? ' is-cancelled' : ''}`}>
              <div className="ticket-main">
                <p className="ticket-admit">
                  {t.ticketFor} · {code}
                </p>
                <h1 className="ticket-title">{camper.firstName} {camper.lastName}</h1>
                <p className="ticket-camp">{camp.name}</p>
                <p className="ticket-meta">{formatRange(camp.startDate, camp.endDate, locale)}</p>
                <p className="ticket-meta">{formatHours(camp, locale)}</p>
                <p className={`ticket-status status-${status}`}>{statusLabel}</p>
              </div>
              <div className="ticket-stub">
                {days > 0 && status !== 'cancelled' ? (
                  <>
                    <span className="ticket-count">{t.countdown.replace('{n}', String(days))}</span>
                    <span className="ticket-count-label">{t.countdownLabel}</span>
                  </>
                ) : (
                  <span className="ticket-count-label">{formatDate(camp.startDate, locale)}</span>
                )}
              </div>
            </div>
          </div>
        </section>

        <div className="wrap ticket-details">
          {status === 'awaiting_payment' && (
            <section className="pay" aria-labelledby="pay-heading">
              <h2 id="pay-heading">{t.payTitle}</h2>
              {settings.paymentEmail && reg.fee != null ? (
                <dl className="pay-list">
                  <div>
                    <dt>{t.payAmount}</dt>
                    <dd>${reg.fee} CAD</dd>
                  </div>
                  <div>
                    <dt>{t.payTo}</dt>
                    <dd>
                      <span className="mono">{settings.paymentEmail}</span>
                      <CopyButton value={settings.paymentEmail} label={t.copy} done={t.copied} />
                    </dd>
                  </div>
                  <div>
                    <dt>{t.payReference}</dt>
                    <dd>
                      <span className="mono">{code}</span>
                      <CopyButton value={code} label={t.copy} done={t.copied} />
                    </dd>
                  </div>
                </dl>
              ) : (
                <p>{t.payPending}</p>
              )}
              {settings.paymentNote && <p className="hint">{settings.paymentNote}</p>}
            </section>
          )}
          {status === 'paid' && <p className="paid-note">{t.paidNote}</p>}
          {qr && (
            <section className="checkin-qr" aria-labelledby="qr-heading">
              {/* Drawn by the qrcode library from our own check-in link. */}
              <div className="checkin-qr-code" role="img" aria-label={code} dangerouslySetInnerHTML={{ __html: qr }} />
              <div>
                <h2 id="qr-heading">{t.checkInCode}</h2>
                <p className="hint">{t.checkInCodeHint}</p>
                <p className="mono">{code}</p>
              </div>
            </section>
          )}
          {status === 'cancelled' && <p className="hint">{t.cancelledNote}</p>}

          {status !== 'cancelled' && (
            <section className="ticket-updates" aria-labelledby="ticket-updates-heading">
              <h2 id="ticket-updates-heading">{st.campUpdates}</h2>
              {campUpdates.length > 0 ? (
                <UpdatesList updates={campUpdates} locale={locale} />
              ) : (
                <p className="hint">{st.noUpdates}</p>
              )}
              <p>
                <Link className="btn btn-quiet" href={`/${locale}/schedule#camp-${camp.id}`}>
                  {st.seeSchedule}
                </Link>
              </p>
            </section>
          )}

          {canCancel && (
            <details className="cancel">
              <summary>{t.cancelTitle}</summary>
              <form action={cancelRegistration}>
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="code" value={code} />
                <button type="submit" className="btn btn-quiet">
                  {fill(t.cancelConfirm, { name: camper.firstName })}
                </button>
              </form>
            </details>
          )}

          <p>
            <Link href={`/${locale}/account`}>{t.back}</Link>
          </p>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
