import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { getSponsorDictionary } from '@/i18n/sponsor'
import config from '@/payload.config'
import type { Media } from '@/payload-types'
import { safeWebsite, sponsorMailto } from '@/promo/sponsor'

export const dynamic = 'force-dynamic'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await props.params
  return { title: isLocale(locale) ? getSponsorDictionary(locale).title : undefined }
}

const picture = (m: unknown): Media | null =>
  m && typeof m === 'object' && (m as Media).url ? (m as Media) : null

export default async function SponsorPage(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getSponsorDictionary(locale)

  const payload = await getPayload({ config: await config })
  const [page, settings, sponsors] = await Promise.all([
    payload.findGlobal({ slug: 'sponsor-page', locale, depth: 1 }),
    payload.findGlobal({ slug: 'site-settings', locale }),
    payload.find({ collection: 'sponsors', locale, depth: 1, where: { active: { equals: true } }, sort: 'order', limit: 100 }),
  ])
  const email = settings.contact?.campEmail
  const ways = page.ways ?? []
  const fill = (s: string, vars: Record<string, string | number>) =>
    s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''))

  return (
    <>
      <SiteHeader locale={locale} path="/sponsor" />
      <main id="main" tabIndex={-1}>
        <section className="stage stage-compact" aria-labelledby="sponsor-heading">
          <div className="wrap">
            <h1 id="sponsor-heading">{t.title}</h1>
            <p className="intro">{page.intro || t.intro}</p>
          </div>
        </section>

        <div className="wrap sponsor-body">
          <section aria-labelledby="ways-heading">
            <h2 id="ways-heading">{t.waysHeading}</h2>
            {ways.length === 0 ? (
              <p className="empty-note">{t.noWays}</p>
            ) : (
              <ul className="sponsor-ways">
                {ways.map((w) => {
                  const photos = (w.photos ?? []).map(picture).filter((m): m is Media => m !== null)
                  return (
                    <li key={w.id} className="sponsor-way">
                      {photos.length > 0 && (
                        <ul className={`way-photos${photos.length > 1 ? ' has-more' : ''}`}>
                          {photos.map((m, i) => (
                            <li key={m.id}>
                              <Image
                                src={m.url!}
                                alt={m.alt || fill(t.photoOf, { n: i + 1, total: photos.length })}
                                width={m.width ?? 1200}
                                height={m.height ?? 900}
                                sizes={i === 0 ? '(max-width: 760px) 92vw, 24rem' : '(max-width: 760px) 30vw, 8rem'}
                              />
                            </li>
                          ))}
                        </ul>
                      )}
                      <div className="way-text">
                        <h3>{w.title}</h3>
                        {w.cost && <p className="way-cost">{w.cost}</p>}
                        {w.body && <p>{w.body}</p>}
                        {email && (
                          <a
                            className="btn way-cta"
                            href={sponsorMailto(email, fill(t.mailSubject, { title: w.title }))}
                            aria-label={fill(t.sponsorThisLabel, { title: w.title })}
                          >
                            {t.sponsorThis}
                          </a>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="sponsor-list" aria-labelledby="sponsors-heading">
            <h2 id="sponsors-heading">{t.sponsorsHeading}</h2>
            <p className="lead">{t.sponsorsIntro}</p>
            {sponsors.docs.length === 0 ? (
              <p className="empty-note">{t.noSponsors}</p>
            ) : (
              <ul className="sponsor-logos">
                {sponsors.docs.map((s) => {
                  const logo = picture(s.logo)
                  const href = safeWebsite(s.website)
                  const mark = logo ? (
                    <Image
                      src={logo.url!}
                      alt={s.name}
                      width={logo.width ?? 600}
                      height={logo.height ?? 300}
                      sizes="(max-width: 760px) 40vw, 12rem"
                    />
                  ) : (
                    <span className="sponsor-name-mark">{s.name}</span>
                  )
                  return (
                    <li key={s.id} className="sponsor-logo">
                      {href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="sponsor-mark"
                          aria-label={fill(t.visitSite, { name: s.name })}
                        >
                          {mark}
                        </a>
                      ) : (
                        <div className="sponsor-mark">{mark}</div>
                      )}
                      {s.gave && <p className="sponsor-gave">{s.gave}</p>}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="sponsor-ask" aria-labelledby="ask-heading">
            <h2 id="ask-heading">{t.askHeading}</h2>
            <p>{t.askBody}</p>
            <p className="sponsor-ask-actions">
              {email && (
                <a className="cta" href={sponsorMailto(email, fill(t.mailSubject, { title: t.title }))}>
                  {t.askButton}
                </a>
              )}
              <Link href={`/${locale}/donate`}>{t.orDonate}</Link>
            </p>
          </section>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
