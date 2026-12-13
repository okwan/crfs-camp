import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { PerformerCard } from '@/components/PerformerCard'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { VideoEmbed } from '@/components/VideoEmbed'
import { isLocale } from '@/i18n/config'
import { fill } from '@/i18n/signup'
import { getPromoDictionary, kindLabel } from '@/i18n/promo'
import config from '@/payload.config'

export const dynamic = 'force-dynamic'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await props.params
  return { title: isLocale(locale) ? getPromoDictionary(locale).watchTitle : undefined }
}

export default async function WatchPage(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getPromoDictionary(locale)

  const payload = await getPayload({ config: await config })
  const [videos, team] = await Promise.all([
    payload.find({ collection: 'videos', sort: 'order', limit: 50, locale, depth: 0 }),
    payload.find({ collection: 'performers', where: { active: { equals: true } }, sort: 'order', limit: 50, locale, depth: 1 }),
  ])

  return (
    <>
      <SiteHeader locale={locale} path="/watch" />
      <main id="main" tabIndex={-1}>
        <section className="stage stage-compact" aria-labelledby="watch-heading">
          <div className="wrap">
            <h1 id="watch-heading">{t.watchTitle}</h1>
            <p className="intro">{t.watchIntro}</p>
          </div>
        </section>

        <div className="wrap promo-body">
          {videos.docs.length === 0 ? (
            <p className="empty-note">{t.noVideos}</p>
          ) : (
            <ul className="video-list">
              {videos.docs
                .filter((v) => v.youtubeId)
                .map((v) => (
                  <li key={v.id}>
                    <VideoEmbed id={v.youtubeId!} title={v.title} playLabel={fill(t.play, { title: v.title })} lang={locale} />
                    <p className="video-kind">{kindLabel(t, v.kind)}</p>
                    <h2 className="video-title">{v.title}</h2>
                    {v.description && <p className="video-desc">{v.description}</p>}
                  </li>
                ))}
            </ul>
          )}

          {team.docs.length > 0 && (
            <section className="team" aria-labelledby="team-heading">
              <h2 id="team-heading">{t.team}</h2>
              <p className="lead">{t.teamIntro}</p>
              <ul className="performers">
                {team.docs.map((p) => (
                  <PerformerCard key={p.id} p={p} t={t} />
                ))}
              </ul>
            </section>
          )}
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
