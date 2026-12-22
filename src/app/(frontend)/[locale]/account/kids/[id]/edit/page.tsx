import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { todayLocal } from '@/attendance/server'
import { getCurrentUser } from '@/auth/currentUser'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { getProfileDictionary } from '@/i18n/profile'
import { fill } from '@/i18n/signup'
import { getStarDictionary } from '@/i18n/star'
import config from '@/payload.config'
import { formatDate } from '@/signup/dates'
import { familyCamper, getUnlockDays, profileLook } from '@/star/profile'
import { lockedOn, lockedPicks } from '@/star/unlocks'

import { StarBuilder } from '../../../../star/build/StarBuilder'

export const dynamic = 'force-dynamic'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await props.params
  return { title: isLocale(locale) ? getProfileDictionary(locale).save : undefined, robots: { index: false, follow: false } }
}

/** The studio, for a child's own star. Saves to the child; nothing is entered in the contest. */
export default async function EditProfilePage(props: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await props.params
  if (!isLocale(locale)) notFound()
  const user = await getCurrentUser()
  if (!user) redirect(`/${locale}/sign-in`)

  const payload = await getPayload({ config: await config })
  const camper = await familyCamper(payload, user, id)
  if (!camper) notFound()
  const p = getProfileDictionary(locale)
  const look = profileLook(camper)
  const lockedNow = lockedOn(await getUnlockDays(payload), todayLocal())
  // What the child already wears stays theirs (the save allows it too).
  const worn = camper.avatar ? lockedPicks(look, lockedNow) : []
  // Unlock days are plain dates; noon in Vancouver reads as the same day in every format.
  const locked = Object.fromEntries(
    Object.entries(lockedNow)
      .filter(([item]) => !worn.includes(item))
      .map(([item, date]) => [
        item,
        fill(p.locked, { date: formatDate(`${date}T19:00:00.000Z`, locale, { month: 'short' }) }),
      ]),
  )
  const profileHref = `/${locale}/account/kids/${camper.id}`

  return (
    <>
      <SiteHeader locale={locale} path="/account" />
      <main id="main" tabIndex={-1} className="star-page star-build">
        <div className="wrap">
          <p className="rollcall-back">
            <Link href={profileHref}>{fill(p.title, { name: look.creatorName })}</Link>
          </p>
          <h1 className="visually-hidden">{fill(p.editStar, { name: look.creatorName })}</h1>
          <StarBuilder
            locale={locale}
            t={getStarDictionary(locale)}
            initial={look}
            starId={null}
            remaining={0}
            theme={null}
            backHref={profileHref}
            profile={{ camperId: camper.id, name: look.creatorName, locked, doneHref: profileHref, p }}
          />
        </div>
      </main>
    </>
  )
}
