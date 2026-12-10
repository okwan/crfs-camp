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
import { choicesOf } from '@/star/StarCard'
import { StarPortrait } from '@/star/StarPortrait'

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

  return (
    <>
      <SiteHeader locale={locale} path={`/star/${star.id}`} />
      <main className="star-page">
        <div className="wrap star-detail">
          <p className="rollcall-back">
            <Link href={`/${locale}/star`}>← {t.title}</Link>
          </p>
          <div className="builder">
            <div className="builder-stage">
              <StarPortrait look={choicesOf(star)} className="builder-portrait" title={star.starName} />
              {star.catchphrase && (
                <p className="builder-catch" aria-hidden="true">
                  “{star.catchphrase}”
                </p>
              )}
            </div>
            <div className="builder-panel">
              <p className="builder-made">{fill(t.madeBy, { name: star.creatorName })}</p>
              <h1 className="star-name">{star.starName}</h1>
              <p className="star-bio">{bio}</p>
              {star.writtenBy === 'ai' && <p className="hint">{t.writtenByAi}</p>}
            </div>
          </div>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
