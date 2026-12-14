import Link from 'next/link'
import type { Payload, Where } from 'payload'
import React from 'react'

import { currentSeason } from '@/admin/overview'
import { signupText } from '@/admin/text'
import { REGISTRATION_STATUSES } from '@/collections/Registrations'

type Props = {
  payload: Payload
  user?: unknown
  i18n: { language: string }
  searchParams?: Record<string, unknown>
}

type Filter = { status?: string; camp?: string }

/** Reads the list's filter from the address, for the simple equals-filters these chips set. */
const current = (searchParams: Props['searchParams']): Filter => {
  const where = (searchParams?.where ?? {}) as Record<string, { equals?: string } | undefined>
  return { status: where.status?.equals, camp: where.camp?.equals }
}

const href = (f: Filter) => {
  const q = new URLSearchParams()
  if (f.status) q.set('where[status][equals]', f.status)
  if (f.camp) q.set('where[camp][equals]', f.camp)
  const s = q.toString()
  return `/admin/collections/registrations${s ? `?${s}` : ''}`
}

/** One-click filters above the sign-up list: by status (with counts) and by camp this season. */
export default async function StatusChips({ payload, user, i18n, searchParams }: Props) {
  const t = signupText(i18n.language)
  const f = current(searchParams)
  const lang = i18n.language === 'zh' ? 'zh' : 'en'
  const season = await currentSeason(payload, lang)
  const camps = season
    ? (await payload.find({ collection: 'camps', where: { season: { equals: season.id } }, sort: 'startDate', depth: 0, pagination: false, locale: lang, overrideAccess: true, select: { name: true } })).docs
    : []

  const campWhere: Where = f.camp ? { camp: { equals: Number(f.camp) } } : {}
  const counts = await Promise.all(
    REGISTRATION_STATUSES.map(async (s) => (await payload.count({ collection: 'registrations', where: { ...campWhere, status: { equals: s } }, user: user as never, overrideAccess: false })).totalDocs),
  )

  return (
    <nav className="crfs-chips" aria-label="Filter">
      <div>
        <Link className={`crfs-chip${!f.status ? ' is-on' : ''}`} href={href({ camp: f.camp })}>
          {t.all}
        </Link>
        {REGISTRATION_STATUSES.map((s, i) => (
          <Link key={s} className={`crfs-chip${f.status === s ? ' is-on' : ''}`} href={href({ ...f, status: s })}>
            {t.status[s]} <span className="crfs-chip__n">{counts[i]}</span>
          </Link>
        ))}
      </div>
      {camps.length > 1 && (
        <div>
          <Link className={`crfs-chip crfs-chip--soft${!f.camp ? ' is-on' : ''}`} href={href({ status: f.status })}>
            {t.allCamps}
          </Link>
          {camps.map((c) => (
            <Link key={c.id} className={`crfs-chip crfs-chip--soft${f.camp === String(c.id) ? ' is-on' : ''}`} href={href({ ...f, camp: String(c.id) })}>
              {c.name}
            </Link>
          ))}
        </div>
      )}
    </nav>
  )
}
