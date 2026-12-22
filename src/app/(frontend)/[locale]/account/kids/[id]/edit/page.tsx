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
import { familyCamper, getUnlockDays, lockedLabels, profileLook } from '@/star/profile'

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
  const locked = lockedLabels(camper, await getUnlockDays(payload), todayLocal(), locale, p.locked)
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
