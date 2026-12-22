import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { hasRole } from '@/access/roles'
import { getCurrentUser } from '@/auth/currentUser'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { fill } from '@/i18n/signup'
import { getStarDictionary } from '@/i18n/star'
import config from '@/payload.config'
import { formatDate } from '@/signup/dates'
import type { Star } from '@/payload-types'
import { dailyShuffle, rankStars } from '@/star/ranking'
import { choicesOf, StarCard } from '@/star/StarCard'
import { PlayButton } from '@/star/play/PlayButton'
import { KidThumb } from '@/star/KidThumb'
import { pictureUrl } from '@/star/pictureUrl'
import { contestPhase, getCurrentContest, myVotes } from '@/star/server'

import { VoteGallery } from './VoteGallery'

/** Only what the public may see: no family account, consent time, notes or live vote counts. */
const publicStar = (s: Star) =>
  ({ id: s.id, starName: s.starName, creatorName: s.creatorName, choices: s.choices, status: s.status, pictureAt: s.pictureAt }) as Star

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
          sort: phase === 'results' && contest.resultsPublished ? '-votes' : '-updatedAt',
          limit: 200,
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

  const voted = phase === 'voting' && contest && user ? await myVotes(payload, user.id, contest.id) : []
  // Organizers' and families' browsers save a picture of each star that has none yet.
  const organizer = hasRole(user, 'organizer')
  const mineIds = mine ? mine.docs.map((s) => s.id) : []
  const showResults = phase === 'results' && Boolean(contest?.resultsPublished)
  const winners = showResults && gallery ? rankStars(gallery.docs) : []
  const votesLabel = (n: number) => (n === 1 ? t.oneVote : fill(t.votesCount, { n }))
  const dateOf = (d: string) => formatDate(d, locale, { year: 'numeric' })

  const statusLabel = (s: string) =>
    ({ draft: t.statusDraft, submitted: t.statusSubmitted, approved: t.statusApproved, rejected: t.statusRejected })[s] ?? s

  return (
    <>
      <SiteHeader locale={locale} path="/star" />
      <main id="main" tabIndex={-1} className="star-page">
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
            {phase === 'judging' && (
              <p className="star-theme">
                {contest?.votingOpens ? fill(t.judging, { date: dateOf(contest.votingOpens) }) : t.closed}
              </p>
            )}
            {phase === 'voting' && contest?.votingCloses && (
              <>
                <p className="star-theme">{fill(t.votingOpen, { date: dateOf(contest.votingCloses) })}</p>
                <p className="hint star-hint">{fill(t.voteHint, { total: contest.votesPerAccount ?? 3 })}</p>
              </>
            )}
            {phase === 'results' && <p className="star-theme">{showResults ? t.resultsOut : t.resultsSoon}</p>}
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
                    <StarCard star={s} t={t} href={`/${locale}/star/${s.id}`} locale={locale} canSave />
                    <PlayButton
                      className="play-pill"
                      label={t.playShort}
                      name={s.starName}
                      look={choicesOf(s)}
                      locale={locale}
                      t={t}
                    />
                    <p className={`star-status status-${s.status}`}>{statusLabel(s.status)}</p>
                    {phase === 'entries' && s.status !== 'approved' && (
                      <Link href={`/${locale}/star/build?edit=${s.id}`}>{t.edit}</Link>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {winners.length > 0 && (
            <section aria-labelledby="winners-heading" className="star-section star-winners">
              <h2 id="winners-heading">{t.winners}</h2>
              <ol className="podium">
                {winners.map(({ star, place }) => (
                  <li key={star.id} className={`podium-${place}`}>
                    <Link href={`/${locale}/star/${star.id}`} className="podium-card">
                      <span className="podium-place">{fill(t.place, { n: t.places[place - 1] })}</span>
                      <KidThumb
                        look={choicesOf(star)}
                        className="star-card-portrait"
                        px={320}
                        picture={pictureUrl(locale, star)}
                      />
                      <span className="star-card-name">{star.starName}</span>
                      <span className="star-card-by">{fill(t.madeBy, { name: star.creatorName })}</span>
                      <span className="podium-votes">{votesLabel(star.votes ?? 0)}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section aria-labelledby="gallery-heading" className="star-section">
            <h2 id="gallery-heading">{t.gallery}</h2>
            {phase === 'voting' && contest && gallery && gallery.docs.length > 0 ? (
              <VoteGallery
                stars={dailyShuffle(gallery.docs).map(publicStar)}
                t={t}
                locale={locale}
                initialVoted={voted}
                ownIds={mineIds}
                total={contest.votesPerAccount ?? 3}
                signedIn={Boolean(user)}
                canSaveAll={organizer}
              />
            ) : gallery && gallery.docs.length > 0 ? (
              <ul className="star-grid">
                {gallery.docs.map((s) => (
                  <li key={s.id}>
                    <StarCard
                      star={s}
                      t={t}
                      href={`/${locale}/star/${s.id}`}
                      locale={locale}
                      canSave={organizer || mineIds.includes(s.id)}
                    />
                    {showResults && <p className="star-status">{votesLabel(s.votes ?? 0)}</p>}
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
