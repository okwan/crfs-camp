import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import config from '@/payload.config'
import { isLocale, localeLabels, locales, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'

// Content comes from the CMS, so render on each request.
export const dynamic = 'force-dynamic'

const TZ = 'America/Vancouver'
const intlLocale = (locale: Locale) => (locale === 'zh' ? 'zh-CN' : 'en-CA')

const fmt = (iso: string, locale: Locale, opts: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleDateString(intlLocale(locale), { timeZone: TZ, ...opts })

const daysUntil = (iso: string) =>
  Math.ceil((new Date(iso).getTime() - Date.now()) / (24 * 60 * 60 * 1000))

export default async function HomePage(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getDictionary(locale)

  const payload = await getPayload({ config: await config })

  const seasons = await payload.find({
    collection: 'seasons',
    where: { status: { equals: 'published' } },
    sort: '-year',
    limit: 1,
    locale,
  })
  const season = seasons.docs[0]

  const camps = season
    ? (
        await payload.find({
          collection: 'camps',
          where: { season: { equals: season.id } },
          sort: 'startDate',
          locale,
          depth: 0,
        })
      ).docs
    : []

  const settings = await payload.findGlobal({ slug: 'site-settings', locale })
  const { contact, donate } = settings

  const year = season?.year ?? new Date().getFullYear() + 1
  const firstCamp = camps[0]
  const days = firstCamp ? daysUntil(firstCamp.startDate) : null

  return (
    <>
      <header className="topbar">
        <Link href={`/${locale}`} className="brand">
          <Image
            src="/brand/crfs-logo-white-text.svg"
            alt="Christian Respite Family Service"
            width={200}
            height={52}
            priority
          />
        </Link>
        <nav aria-label={t.language} className="lang">
          {locales.map((l) => (
            <Link
              key={l}
              href={`/${l}`}
              lang={l === 'zh' ? 'zh-Hans' : 'en'}
              aria-current={l === locale ? 'page' : undefined}
            >
              {localeLabels[l]}
            </Link>
          ))}
        </nav>
      </header>

      <main>
        <section className="stage" aria-labelledby="hero-heading">
          <div className="stage-inner">
            <div className="stage-copy">
              <h1 id="hero-heading">{t.headline.replace('{year}', String(year))}</h1>
              <p className="intro">{t.intro}</p>
              <span className="cta" aria-disabled="true">
                {t.signUpSoon}
              </span>
            </div>

            <div className="ticket" role="img" aria-label={`${t.ticketTitle} ${year}`}>
              <div className="ticket-main">
                <p className="ticket-admit">{t.ticketAdmit}</p>
                <p className="ticket-title">
                  {t.ticketTitle}
                  <span className="ticket-year">{year}</span>
                </p>
                {firstCamp && (
                  <p className="ticket-meta">
                    {t.firstCampStarts}{' '}
                    {fmt(firstCamp.startDate, locale, { month: 'long', day: 'numeric' })}
                  </p>
                )}
              </div>
              <div className="ticket-stub">
                {days != null && days > 0 ? (
                  <>
                    <span className="ticket-count">{days}</span>
                    <span className="ticket-count-label">{days === 1 ? t.dayToGo : t.daysToGo}</span>
                  </>
                ) : (
                  <span className="ticket-count">{year}</span>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="lineup" aria-labelledby="camps-heading">
          <div className="wrap">
            <h2 id="camps-heading">{t.lineup}</h2>
            {camps.length === 0 ? (
              <p className="lead">{t.noCamps}</p>
            ) : (
              <>
                <p className="lead">{t.lineupIntro}</p>
                <ol className="programme">
                  {camps.map((camp) => (
                    <li key={camp.id} className="act">
                      <p className="act-date">
                        <span className="act-month">
                          {fmt(camp.startDate, locale, { month: 'short' })}
                        </span>
                        <span className="act-days">
                          {fmt(camp.startDate, 'en', { day: 'numeric' })}–
                          {fmt(camp.endDate, 'en', { day: 'numeric' })}
                        </span>
                      </p>
                      <div className="act-body">
                        <h3>{camp.name}</h3>
                        {camp.summary && <p>{camp.summary}</p>}
                      </div>
                      <dl className="act-facts">
                        {(camp.minAge != null || camp.maxAge != null) && (
                          <div>
                            <dt>{t.ages}</dt>
                            <dd>
                              {camp.minAge ?? ''}–{camp.maxAge ?? ''}
                            </dd>
                          </div>
                        )}
                        {camp.price != null && (
                          <div>
                            <dt>{t.fee}</dt>
                            <dd>${camp.price}</dd>
                          </div>
                        )}
                        {camp.capacity != null && (
                          <div>
                            <dt>{t.spots}</dt>
                            <dd>{camp.capacity}</dd>
                          </div>
                        )}
                      </dl>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </div>
        </section>

        <section className="info wrap" aria-label={`${t.donate}, ${t.contact}`}>
          <div className="info-block">
            <h2>{t.donateTitle}</h2>
            <p>{t.donateIntro}</p>
            <ul>
              {donate?.zeffyUrl && (
                <li>
                  <a href={donate.zeffyUrl}>{t.zeffy}</a>
                </li>
              )}
              {donate?.eTransferEmail && (
                <li>
                  {t.eTransfer}: <span className="nowrap">{donate.eTransferEmail}</span>
                </li>
              )}
              {donate?.cashChequeNote && (
                <li>
                  {t.cashCheque}: {donate.cashChequeNote}
                </li>
              )}
            </ul>
          </div>

          <div className="info-block">
            <h2>{t.contactTitle}</h2>
            <ul>
              {contact?.campEmail && (
                <li>
                  {t.campEmail}: <a href={`mailto:${contact.campEmail}`}>{contact.campEmail}</a>
                </li>
              )}
              {contact?.generalEmail && (
                <li>
                  {t.generalEmail}:{' '}
                  <a href={`mailto:${contact.generalEmail}`}>{contact.generalEmail}</a>
                </li>
              )}
              {contact?.phone && (
                <li>
                  {t.phone}:{' '}
                  <a href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}>{contact.phone}</a>
                </li>
              )}
              {contact?.website && (
                <li>
                  {t.website}:{' '}
                  <a href={contact.website}>{contact.website.replace(/^https?:\/\//, '')}</a>
                </li>
              )}
            </ul>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="wrap">
          <Image
            src="/brand/crfs-logo-dark-text.svg"
            alt=""
            width={160}
            height={42}
          />
          <p>{t.footer}</p>
        </div>
      </footer>
    </>
  )
}
