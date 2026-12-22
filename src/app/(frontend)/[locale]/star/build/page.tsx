import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { getCurrentUser } from '@/auth/currentUser'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { getStarDictionary } from '@/i18n/star'
import config from '@/payload.config'
import { validChoices } from '@/star/options'
import { contestPhase, generationsUsed, getCurrentContest } from '@/star/server'

import { StarBuilder } from './StarBuilder'

export const dynamic = 'force-dynamic'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await props.params
  return { title: isLocale(locale) ? getStarDictionary(locale).title : undefined }
}

export default async function BuildPage(props: {
  params: Promise<{ locale: string }>
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getStarDictionary(locale)

  const user = await getCurrentUser()
  if (!user) redirect(`/${locale}/sign-in`)

  const payload = await getPayload({ config: await config })
  const contest = await getCurrentContest(payload, locale)
  if (!contest || contestPhase(contest) !== 'entries') redirect(`/${locale}/star`)

  // "Change my star" on a star that isn't in the gallery yet.
  const { edit } = await props.searchParams
  let initial = null
  let starId: number | null = null
  if (edit) {
    const star = await payload.findByID({ collection: 'stars', id: Number(edit), depth: 0, overrideAccess: true }).catch(() => null)
    const owner = star && (typeof star.guardian === 'object' ? star.guardian.id : star.guardian)
    if (star && owner === user.id && star.status !== 'approved') {
      initial = validChoices(star.choices as never)
      starId = star.id
    }
  }

  const used = await generationsUsed(payload, user.id, contest.id)
  const remaining = Math.max(0, (contest.generationsPerAccount ?? 10) - used)

  return (
    <>
      <SiteHeader locale={locale} path="/star/build" />
      <main id="main" tabIndex={-1} className="star-page star-build">
        <div className="wrap">
          <p className="rollcall-back">
            <Link href={`/${locale}/star`}>{t.title}</Link>
          </p>
          <h1 className="visually-hidden">{t.title}</h1>
          <StarBuilder
            locale={locale}
            t={t}
            initial={initial}
            starId={starId}
            remaining={remaining}
            theme={contest.theme ?? null}
            backHref={`/${locale}/star`}
          />
        </div>
      </main>
    </>
  )
}
