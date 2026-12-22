import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { hasRole } from '@/access/roles'
import { getCurrentUser } from '@/auth/currentUser'
import { SiteFooter } from '@/components/SiteFooter'
import { PageHead } from '@/components/PageHead'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { fill } from '@/i18n/signup'
import { getStarDictionary } from '@/i18n/star'
import config from '@/payload.config'
import { choicesOf } from '@/star/StarCard'
import { rankStars } from '@/star/ranking'
import { PlayButton } from '@/star/play/PlayButton'
import { KidThumb } from '@/star/KidThumb'
import { PICTURE_PX, pictureUrl } from '@/star/pictureUrl'
import { canSavePicture } from '@/star/pictures'
import { contestPhase, getCurrentContest, myVotes } from '@/star/server'

import { VoteButton } from './VoteButton'

export const dynamic = 'force-dynamic'

async function load(id: string) {
  const payload = await getPayload({ config: await config })
  const star = await payload.findByID({ collection: 'stars', id: Number(id), depth: 0, overrideAccess: true }).catch(() => null)
  if (!star) return null
  if (star.status === 'approved') return star
  // Not public yet: only the family and organizers.
  const user = await getCurrentUser()
  const owner = typeof star.guardian === 'object' ? star.guardian.id : star.guardian
  return user && (owner === user.id || hasRole(user, 'organizer')) ? star : null
}

export async function generateMetadata(props: { params: Promise<{ locale: string; id: string }> }): Promise<Metadata> {
  const { id } = await props.params
  const star = await load(id)
  return { title: star?.starName }
}

export default async function StarPage(props: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getStarDictionary(locale)
  const star = await load(id)
  if (!star) notFound()
  const bio = locale === 'zh' ? star.bioZh : star.bioEn

  // Voting and results belong to the current contest only.
  const payload = await getPayload({ config: await config })
  const [user, contest] = await Promise.all([getCurrentUser(), getCurrentContest(payload, locale)])
  const starContest = typeof star.contest === 'object' ? star.contest.id : star.contest
  const current = contest && contest.id === starContest ? contest : null
  const phase = contestPhase(current)
  const owner = typeof star.guardian === 'object' ? star.guardian.id : star.guardian
  const canVote = phase === 'voting' && star.status === 'approved' && current
  const voted = canVote && user ? await myVotes(payload, user.id, current.id) : []
  const total = current?.votesPerAccount ?? 3
  const picture = pictureUrl(locale, star)

  let place: number | null = null
  if (current && phase === 'results' && current.resultsPublished && star.status === 'approved') {
    const all = await payload.find({
      collection: 'stars',
      where: { and: [{ contest: { equals: current.id } }, { status: { equals: 'approved' } }] },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { votes: true },
    })
    place = rankStars(all.docs).find((r) => r.star.id === star.id)?.place ?? null
  }

  return (
    <>
      <SiteHeader locale={locale} path={`/star/${star.id}`} />
      <main id="main" tabIndex={-1} className="star-page">
        <PageHead back={{ href: `/${locale}/star`, label: t.title }} overlap />
        <div className="wrap star-detail">
          <div className="builder">
            <div className="builder-stage">
              <KidThumb
                look={choicesOf(star)}
                className="builder-portrait"
                title={star.starName}
                px={PICTURE_PX}
                picture={picture}
                saveTo={!picture && user && canSavePicture(user, star) ? `/${locale}/star/${star.id}/picture` : undefined}
              />
              {star.catchphrase && (
                <p className="builder-catch" aria-hidden="true">
                  “{star.catchphrase}”
                </p>
              )}
            </div>
            <div className="builder-panel">
              {place && <p className="podium-place">{fill(t.place, { n: t.places[place - 1] })}</p>}
              <p className="builder-made">{fill(t.madeBy, { name: star.creatorName })}</p>
              <h1 className="star-name">{star.starName}</h1>
              {user && owner === user.id && (
                <PlayButton className="cta play-cta" label={t.playWith} name={star.starName} look={choicesOf(star)} locale={locale} t={t} />
              )}
              <p className="star-bio">{bio}</p>
              {star.writtenBy === 'ai' && <p className="hint">{t.writtenByAi}</p>}
              {canVote &&
                (!user ? (
                  <Link className="btn" href={`/${locale}/sign-in`}>
                    {t.signInToVote}
                  </Link>
                ) : owner === user.id ? (
                  <p className="star-status">{t.ownStar}</p>
                ) : (
                  <VoteButton
                    starId={star.id}
                    name={star.starName}
                    voted={voted.includes(star.id)}
                    left={Math.max(0, total - voted.length)}
                    total={total}
                    t={t}
                  />
                ))}
            </div>
          </div>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
