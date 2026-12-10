import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { canTakeAttendance } from '@/attendance/server'
import { getCurrentUser } from '@/auth/currentUser'
import { familyCampIds } from '@/collections/Photos'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { getPhotosDictionary } from '@/i18n/photos'
import config from '@/payload.config'
import { formatRange } from '@/signup/dates'

import { PhotoGrid, type GridPhoto } from './PhotoGrid'
import { PhotoUploader } from './PhotoUploader'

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
      <main className="album wrap">
        <p className="rollcall-back">
          <Link href={`/${locale}/photos`}>← {t.backToAlbums}</Link>
        </p>
        <h1>{camp.name}</h1>
        <p className="auth-lead">{formatRange(camp.startDate, camp.endDate, locale)}</p>

        {isStaff && <PhotoUploader campId={camp.id} noConsent={noConsent} t={t} />}

        {grid.length === 0 ? <p className="hint">{t.empty}</p> : <PhotoGrid photos={grid} canHide={isStaff} t={t} />}
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
