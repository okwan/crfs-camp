import type { Payload, Where } from 'payload'

import { hasRole } from '../access/roles'
import type { Locale } from '../i18n/config'
import type { User } from '../payload-types'
import { currentSeason } from './overview'

export type UploadCamp = {
  id: number
  name: string
  /** Children in this camp whose parents said no to photos, to keep out of every shot. */
  noConsent: string[]
}

/**
 * The camps this person can add photos to on the CMS Photos page: every camp this season for
 * organizers, only the camps they lead for leaders. Each comes with its no-photo list.
 */
export async function uploadCamps(payload: Payload, user: User, locale: Locale = 'en'): Promise<UploadCamp[]> {
  const organizer = hasRole(user, 'organizer')
  if (!organizer && !hasRole(user, 'leader')) return []
  const season = await currentSeason(payload, locale)
  if (!season) return []
  const where: Where = organizer
    ? { season: { equals: season.id } }
    : { and: [{ season: { equals: season.id } }, { leaders: { contains: user.id } }] }
  const camps = await payload.find({
    collection: 'camps',
    where,
    sort: 'startDate',
    depth: 0,
    pagination: false,
    locale,
    overrideAccess: true,
    select: { name: true },
  })
  if (!camps.docs.length) return []

  const regs = await payload.find({
    collection: 'registrations',
    where: { and: [{ camp: { in: camps.docs.map((c) => c.id) } }, { status: { not_equals: 'cancelled' } }] },
    depth: 1,
    pagination: false,
    overrideAccess: true,
    select: { camp: true, camper: true, consent: true },
  })
  const noConsent = new Map<number, string[]>()
  for (const r of regs.docs) {
    if (r.consent?.photos || typeof r.camper !== 'object' || !r.camper) continue
    const campId = typeof r.camp === 'object' ? r.camp.id : r.camp
    const list = noConsent.get(campId) ?? []
    list.push(`${r.camper.firstName} ${r.camper.lastName}`.trim())
    noConsent.set(campId, list)
  }
  return camps.docs.map((c) => ({ id: c.id, name: c.name, noConsent: (noConsent.get(c.id) ?? []).sort() }))
}
