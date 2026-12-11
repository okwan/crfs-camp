import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { hasRole } from '@/access/roles'
import { campsForStaff } from '@/attendance/server'
import { getCurrentUser } from '@/auth/currentUser'
import { familyCampIds } from '@/collections/Photos'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { getPhotosDictionary } from '@/i18n/photos'
import { fill } from '@/i18n/signup'
import config from '@/payload.config'
import type { Camp } from '@/payload-types'
import { formatRange } from '@/signup/dates'
import { pageMeta } from '@/i18n/titles'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  return pageMeta(locale, 'photos', { private: true })
}


export const dynamic = 'force-dynamic'

export default async function AlbumsPage(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getPhotosDictionary(locale)

  const user = await getCurrentUser()
  if (!user) redirect(`/${locale}/sign-in`)

  const payload = await getPayload({ config: await config })
  const staffCamps = await campsForStaff(payload, user, locale)
  const familyIds = await familyCampIds(payload, user.id)
  const familyCamps = familyIds.length
    ? (
        await payload.find({
          collection: 'camps',
          where: { id: { in: familyIds } },
          locale,
          depth: 0,
          limit: 50,
          sort: 'startDate',
          overrideAccess: true,
        })
      ).docs
    : []
  const camps: Camp[] = [...new Map([...staffCamps, ...familyCamps].map((c) => [c.id, c])).values()]

  const albums = await Promise.all(
    camps.map(async (camp) => {
      const photos = await payload.find({
        collection: 'photos',
        where: { camp: { equals: camp.id } },
        limit: 1,
        depth: 0,
        user,
        overrideAccess: false,
      })
      return { camp, count: photos.totalDocs, cover: photos.docs[0]?.sizes?.thumb?.url ?? null }
    }),
  )

  return (
    <>
      <SiteHeader locale={locale} path="/photos" />
      <main id="main" tabIndex={-1} className="account-page">
        <section className="stage stage-compact" aria-labelledby="photos-heading">
          <div className="wrap">
            <h1 id="photos-heading">{t.title}</h1>
            <p className="intro">{t.intro}</p>
          </div>
        </section>
        <div className="account wrap">
          {albums.length === 0 ? (
            <p>{t.noAlbums}</p>
          ) : (
            <ul className="albums">
              {albums.map(({ camp, count, cover }) => (
                <li key={camp.id}>
                  <Link href={`/${locale}/photos/${camp.id}`} className="album-card">
                    <span className="album-cover">
                      {cover ? (
                        // eslint-disable-next-line @next/next/no-img-element -- private files need the signed-in cookie
                        <img src={cover} alt="" />
                      ) : (
                        <span className="album-cover-empty" aria-hidden="true">
                          ★
                        </span>
                      )}
                    </span>
                    <span className="album-name">{camp.name}</span>
                    <span className="album-meta">
                      {formatRange(camp.startDate, camp.endDate, locale)} ·{' '}
                      {fill(t.album, { n: count })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {hasRole(user, 'organizer', 'leader') && <p className="hint">{t.staffOnly}</p>}
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
