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

const formatDate = (iso: string, locale: Locale) =>
  new Date(iso).toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en-CA', {
    month: 'long',
    day: 'numeric',
    timeZone: 'America/Vancouver',
  })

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

  return (
    <div className="page">
      <header className="header">
        <Image
          src="/brand/crfs-logo-dark-text.svg"
          alt="Christian Respite Family Service"
          width={220}
          height={58}
          priority
        />
        <nav aria-label={t.language} className="lang">
          {locales.map((l) => (
            <Link key={l} href={`/${l}`} aria-current={l === locale ? 'true' : undefined}>
              {localeLabels[l]}
            </Link>
          ))}
        </nav>
      </header>

      <main>
        <section className="hero">
          <h1>
            {t.siteTitle}
            {season ? ` ${season.year}` : ''}
          </h1>
          <p className="tagline">{t.tagline}</p>
          <span className="button" aria-disabled="true">
            {t.signUpSoon}
          </span>
        </section>

        <section aria-labelledby="camps-heading">
          <h2 id="camps-heading">{t.camps}</h2>
          {camps.length === 0 ? (
            <p>{t.noCamps}</p>
          ) : (
            <ul className="cards">
              {camps.map((camp) => (
                <li key={camp.id} className="card">
                  <h3>{camp.name}</h3>
                  <p className="dates">
                    {formatDate(camp.startDate, locale)} – {formatDate(camp.endDate, locale)}
                  </p>
                  {camp.summary && <p>{camp.summary}</p>}
                  {(camp.minAge != null || camp.maxAge != null) && (
                    <p>
                      {t.ages}: {camp.minAge ?? ''}–{camp.maxAge ?? ''}
                    </p>
                  )}
                  {camp.price != null && (
                    <p>
                      {t.fee}: ${camp.price} CAD
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="donate-heading">
          <h2 id="donate-heading">{t.donate}</h2>
          <p>{t.donateIntro}</p>
          <ul className="plain">
            {donate?.zeffyUrl && (
              <li>
                <a href={donate.zeffyUrl}>{t.zeffy}</a>
              </li>
            )}
            {donate?.eTransferEmail && (
              <li>
                {t.eTransfer}: {donate.eTransferEmail}
              </li>
            )}
            {donate?.cashChequeNote && (
              <li>
                {t.cashCheque}: {donate.cashChequeNote}
              </li>
            )}
          </ul>
        </section>

        <section aria-labelledby="contact-heading">
          <h2 id="contact-heading">{t.contact}</h2>
          <ul className="plain">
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
                {t.phone}: <a href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}>{contact.phone}</a>
              </li>
            )}
            {contact?.website && (
              <li>
                {t.website}: <a href={contact.website}>{contact.website.replace(/^https?:\/\//, '')}</a>
              </li>
            )}
          </ul>
        </section>
      </main>
    </div>
  )
}
