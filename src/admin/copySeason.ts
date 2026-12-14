import type { Payload, PayloadHandler, PayloadRequest } from 'payload'

import { hasRole } from '../access/roles'

/** 52 weeks: next year's camp starts on the same weekday, in the same week of summer. */
const YEAR_MS = 364 * 24 * 60 * 60 * 1000
export const nextYear = (iso?: string | null) => (iso ? new Date(new Date(iso).getTime() + YEAR_MS).toISOString() : iso)

/**
 * Copies a season and all its camps (both languages, schedules, prices, leaders) to the next year,
 * as a draft families can't see. Dates move forward 52 weeks; sign-ups, photos and updates stay behind.
 */
export async function copySeasonToNextYear(payload: Payload, seasonId: number, req?: PayloadRequest) {
  const season = await payload.findByID({ collection: 'seasons', id: seasonId, depth: 0, locale: 'all' as never, overrideAccess: true, req })
  const year = season.year + 1
  const taken = await payload.count({ collection: 'seasons', where: { year: { equals: year } }, overrideAccess: true, req })
  if (taken.totalDocs) return { error: 'exists' as const, year }

  const names = season.name as unknown as Record<string, string>
  const copy = await payload.duplicate({
    collection: 'seasons',
    id: seasonId,
    overrideAccess: true,
    req,
    data: {
      year,
      status: 'draft',
      signupOpens: nextYear(season.signupOpens),
      signupCloses: nextYear(season.signupCloses),
    },
  })
  // "Summer 2027" → "Summer 2028", in each language.
  for (const [locale, name] of Object.entries(names ?? {})) {
    if (!name) continue
    const renamed = name.includes(String(season.year)) ? name.replaceAll(String(season.year), String(year)) : `${name} ${year}`
    await payload.update({ collection: 'seasons', id: copy.id, locale: locale as 'en' | 'zh', data: { name: renamed }, overrideAccess: true, req })
  }

  const camps = await payload.find({ collection: 'camps', where: { season: { equals: seasonId } }, depth: 0, pagination: false, overrideAccess: true, req })
  for (const camp of camps.docs) {
    await payload.duplicate({
      collection: 'camps',
      id: camp.id,
      overrideAccess: true,
      req,
      data: {
        season: copy.id,
        startDate: nextYear(camp.startDate)!,
        endDate: nextYear(camp.endDate)!,
        albumClosesOn: nextYear(camp.albumClosesOn),
      },
    })
  }
  return { id: copy.id, year, camps: camps.docs.length }
}

/** POST /api/seasons/:id/copy-to-next-year (organizers). */
export const copySeasonHandler: PayloadHandler = async (req) => {
  if (!hasRole(req.user, 'organizer')) return Response.json({ error: 'Not allowed.' }, { status: 403 })
  const id = Number(req.routeParams?.id)
  const exists = id ? await req.payload.count({ collection: 'seasons', where: { id: { equals: id } }, overrideAccess: true }) : null
  if (!exists?.totalDocs) return Response.json({ error: 'Season not found.' }, { status: 404 })
  const result = await copySeasonToNextYear(req.payload, id, req)
  if ('error' in result) return Response.json(result, { status: 409 })
  return Response.json(result, { status: 201 })
}
