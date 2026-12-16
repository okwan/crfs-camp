import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import config from '@/payload.config'
import { SiteFooter } from '@/components/SiteFooter'
import { PerformerCard } from '@/components/PerformerCard'
import { SiteHeader } from '@/components/SiteHeader'
import { StartupScreen } from '@/components/StartupScreen'
import { TicketTilt } from '@/components/TicketTilt'
import { VideoEmbed } from '@/components/VideoEmbed'
import { getPromoDictionary } from '@/i18n/promo'
import { isLocale, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { fill, getSignupDictionary } from '@/i18n/signup'
import { signupWindow } from '@/signup/server'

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
  const s = getSignupDictionary(locale)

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
  const { contact } = settings
  const p = getPromoDictionary(locale)
  const [featuredRes, teamRes] = await Promise.all([
    payload.find({ collection: 'videos', where: { featured: { equals: true } }, sort: 'order', limit: 1, locale, depth: 0 }),
    payload.find({ collection: 'performers', where: { active: { equals: true } }, sort: 'order', limit: 4, locale, depth: 1 }),
  ])
  const featured = featuredRes.docs[0]
  const team = teamRes.docs

  const year = season?.year ?? new Date().getFullYear() + 1
  const signup = signupWindow(season ?? null)
  const firstCamp = camps[0]
  const days = firstCamp ? daysUntil(firstCamp.startDate) : null

  return (
    <>
      <StartupScreen
        year={year}
        poster={typeof season?.poster === 'object' && season.poster?.url ? season.poster.url : null}
        skipLabel={p.skipIntro}
        tagline={p.posterTag}
        headline={t.headline.replace('{year}', String(year))}
      />
      <SiteHeader locale={locale} />

      <main id="main" tabIndex={-1}>
        <section className="stage stage-poster" aria-labelledby="hero-heading">
          <div className="stage-inner">
            <div className="stage-copy">
              <h1 id="hero-heading">
                {t.headline.split('{year}').map((part, i) => (
                  <React.Fragment key={i}>
                    {i > 0 && (
                      <span className="overprint" data-ink={year}>
                        {year}
                      </span>
                    )}
                    {part}
                  </React.Fragment>
                ))}
              </h1>
              <p className="intro">{t.intro}</p>
              {signup.state === 'open' ? (
                <Link className="cta" href={`/${locale}/sign-up`}>
                  {s.signUpNow}
                </Link>
              ) : (
                <span className="cta" aria-disabled="true">
                  {signup.state === 'not_yet'
                    ? fill(s.opensOn, {
                        date: fmt(signup.opens, locale, { month: 'long', day: 'numeric' }),
                      })
                    : signup.state === 'closed'
                      ? fill(s.closed, { year })
                      : t.signUpSoon}
                </span>
              )}
            </div>

            <div className="ticket-tilt">
            <TicketTilt>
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
            </TicketTilt>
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

        {(featured || team.length > 0) && (
          <section className="home-promo" aria-labelledby="promo-heading">
            <div className="wrap">
              <h2 id="promo-heading">{p.team}</h2>
              <p className="lead">{p.teamIntro}</p>
              {featured?.youtubeId && (
                <div className="home-video">
                  <VideoEmbed
                    id={featured.youtubeId}
                    title={featured.title}
                    playLabel={fill(p.play, { title: featured.title })}
                    lang={locale}
                  />
                </div>
              )}
              {team.length > 0 && (
                <ul className="performers">
                  {team.map((m) => (
                    <PerformerCard key={m.id} p={m} t={p} />
                  ))}
                </ul>
              )}
              <p>
                <Link href={`/${locale}/watch`}>{p.seeAll}</Link>
              </p>
            </div>
          </section>
        )}

        <section className="info wrap" aria-label={`${t.donate}, ${t.contact}`}>
          <div className="info-block">
            <h2>{t.donateTitle}</h2>
            <p>{t.donateIntro}</p>
            <Link className="btn btn-primary btn-inline" href={`/${locale}/donate`}>
              {p.donate}
            </Link>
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

      <SiteFooter locale={locale} />
    </>
  )
}
