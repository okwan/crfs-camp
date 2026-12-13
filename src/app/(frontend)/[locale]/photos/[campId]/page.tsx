import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { campDates, canTakeAttendance, localDate } from '@/attendance/server'
import { getCurrentUser } from '@/auth/currentUser'
import { familyCampIds } from '@/collections/Photos'
import { PageHead } from '@/components/PageHead'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { getPhotosDictionary } from '@/i18n/photos'
import config from '@/payload.config'
import { fill } from '@/i18n/signup'
import { formatDate, formatRange } from '@/signup/dates'
import { albumClosed } from '@/collections/Photos'

import { PhotoGrid, type GridPhoto } from './PhotoGrid'
import { PhotoUploader } from './PhotoUploader'
import { pageMeta } from '@/i18n/titles'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  return pageMeta(locale, 'photos', { private: true })
}


export const dynamic = 'force-dynamic'

export default async function AlbumPage(props: { params: Promise<{ locale: string; campId: string }> }) {
  const { locale, campId } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getPhotosDictionary(locale)

  const user = await getCurrentUser()
  if (!user) redirect(`/${locale}/sign-in`)

  const payload = await getPayload({ config: await config })
  const camp = await payload
    .findByID({ collection: 'camps', id: Number(campId), depth: 0, locale, overrideAccess: true })
    .catch(() => null)
  if (!camp) notFound()

  const isStaff = canTakeAttendance(user, camp)
  if (!isStaff && !(await familyCampIds(payload, user.id)).includes(camp.id)) notFound()

  const closed = albumClosed(camp)
  const closedOn = camp.albumClosesOn ? formatDate(camp.albumClosesOn, locale, { year: 'numeric' }) : ''

  // Label each photo with the camp day it was added on.
  const days = new Map(campDates(camp).map((d) => [d.date, d.day]))
  const first = campDates(camp)[0]?.date ?? ''
  const groupOf = (createdAt: string) => {
    const date = localDate(createdAt)
    const day = days.get(date)
    if (day) return `${fill(t.day, { n: day })} · ${formatDate(`${date}T19:00:00.000Z`, locale, { weekday: 'long' })}`
    return date < first ? t.beforeCamp : t.afterCamp
  }

  const photos = await payload.find({
    collection: 'photos',
    where: { camp: { equals: camp.id } },
    sort: '-createdAt',
    pagination: false,
    depth: 0,
    user,
    overrideAccess: false,
  })
  const grid: GridPhoto[] = photos.docs
    .filter((p) => p.url)
    .map((p) => ({
      id: p.id,
      url: p.url!,
      thumb: p.sizes?.thumb?.url ?? p.url!,
      caption: p.caption ?? '',
      width: p.width ?? 0,
      height: p.height ?? 0,
      hidden: Boolean(p.hidden),
      filename: p.filename ?? `photo-${p.id}.jpg`,
      group: groupOf(p.createdAt),
    }))

  // Staff are reminded who must stay out of photos.
  let noConsent: string[] = []
  if (isStaff) {
    const regs = await payload.find({
      collection: 'registrations',
      where: { and: [{ camp: { equals: camp.id } }, { status: { not_equals: 'cancelled' } }] },
      depth: 1,
      pagination: false,
      overrideAccess: true,
    })
    noConsent = regs.docs
      .filter((r) => !r.consent?.photos && typeof r.camper === 'object')
      .map((r) => (typeof r.camper === 'object' ? `${r.camper.firstName} ${r.camper.lastName}` : ''))
      .sort()
  }

  return (
    <>
      <SiteHeader locale={locale} path={`/photos/${camp.id}`} />
      <main id="main" tabIndex={-1}>
        <PageHead
          back={{ href: `/${locale}/photos`, label: t.backToAlbums }}
          title={camp.name}
          sub={formatRange(camp.startDate, camp.endDate, locale)}
        />
        <div className="album wrap">

        {closed && (
          <p className="album-closed" role="status">
            {fill(isStaff ? t.closedStaff : t.closedFamily, { date: closedOn })}
          </p>
        )}
        {!closed && isStaff && closedOn && <p className="hint">{fill(t.closesOn, { date: closedOn })}</p>}

        {isStaff && <PhotoUploader campId={camp.id} noConsent={noConsent} t={t} />}

        {closed && !isStaff ? null : grid.length === 0 ? <p className="hint">{t.empty}</p> : <PhotoGrid photos={grid} canHide={isStaff} t={t} />}
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
