import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { getCurrentUser } from '@/auth/currentUser'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { fill } from '@/i18n/signup'
import { getStarDictionary } from '@/i18n/star'
import config from '@/payload.config'
import { formatDate } from '@/signup/dates'
import { StarCard } from '@/star/StarCard'
import { contestPhase, getCurrentContest } from '@/star/server'

export const dynamic = 'force-dynamic'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await props.params
  return { title: isLocale(locale) ? getStarDictionary(locale).title : undefined }
}

export default async function StarHome(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getStarDictionary(locale)

  const payload = await getPayload({ config: await config })
  const [user, contest] = await Promise.all([getCurrentUser(), getCurrentContest(payload, locale)])
  const phase = contestPhase(contest)

  const [gallery, mine] = await Promise.all([
    contest
      ? payload.find({
          collection: 'stars',
          where: { and: [{ contest: { equals: contest.id } }, { status: { equals: 'approved' } }] },
          sort: '-updatedAt',
          limit: 60,
          depth: 0,
          overrideAccess: true,
        })
      : null,
    contest && user
      ? payload.find({
          collection: 'stars',
          where: { and: [{ contest: { equals: contest.id } }, { guardian: { equals: user.id } }] },
          sort: '-updatedAt',
          limit: 30,
          depth: 0,
          overrideAccess: true,
        })
      : null,
  ])

  const statusLabel = (s: string) =>
    ({ draft: t.statusDraft, submitted: t.statusSubmitted, approved: t.statusApproved, rejected: t.statusRejected })[s] ?? s

  return (
    <>
      <SiteHeader locale={locale} path="/star" />
      <main className="star-page">
        <section className="stage stage-compact star-hero" aria-labelledby="star-heading">
          <div className="wrap">
            <h1 id="star-heading">
              <span aria-hidden="true">★ </span>
              {contest?.name ?? t.title}
            </h1>
            <p className="intro">{t.intro}</p>
            {contest?.theme && <p className="star-theme">{fill(t.theme, { theme: contest.theme })}</p>}
            {phase === 'entries' &&
              (user ? (
                <Link className="cta" href={`/${locale}/star/build`}>
                  {t.play}
                </Link>
              ) : (
                <>
                  <Link className="cta" href={`/${locale}/sign-in`}>
                    {t.play}
                  </Link>
                  <p className="hint star-hint">{t.signInToPlay}</p>
                </>
              ))}
            {phase === 'entries' && contest && (
              <p className="hint star-hint">
                {fill(t.entriesClose, { date: formatDate(contest.entriesClose, locale, { year: 'numeric' }) })}
              </p>
            )}
            {phase === 'soon' && contest && (
              <p className="star-theme">{fill(t.soon, { date: formatDate(contest.entriesOpen, locale, { year: 'numeric' }) })}</p>
            )}
            {(phase === 'judging' || phase === 'voting' || phase === 'results') && <p className="star-theme">{t.closed}</p>}
            {phase === 'none' && <p className="star-theme">{t.none}</p>}
          </div>
        </section>

        <div className="wrap star-body">
          {mine && mine.docs.length > 0 && (
            <section aria-labelledby="mine-heading" className="star-section">
              <h2 id="mine-heading">{t.yourStars}</h2>
              <ul className="star-grid">
                {mine.docs.map((s) => (
                  <li key={s.id}>
                    <StarCard star={s} t={t} href={`/${locale}/star/${s.id}`} />
                    <p className={`star-status status-${s.status}`}>{statusLabel(s.status)}</p>
                    {phase === 'entries' && s.status !== 'approved' && (
                      <Link href={`/${locale}/star/build?edit=${s.id}`}>{t.edit}</Link>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="gallery-heading" className="star-section">
            <h2 id="gallery-heading">{t.gallery}</h2>
            {gallery && gallery.docs.length > 0 ? (
              <ul className="star-grid">
                {gallery.docs.map((s) => (
                  <li key={s.id}>
                    <StarCard star={s} t={t} href={`/${locale}/star/${s.id}`} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="hint">{t.galleryEmpty}</p>
            )}
          </section>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
