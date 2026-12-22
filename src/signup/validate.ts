import type { SignupDictionary } from '../i18n/signup'
import { fill } from '../i18n/signup'
import { ageOn, campStarted } from './dates'
import { fieldName, MAX_KIDS, type SignupAnswers } from './form'

/** What the sign-up checks need to know about each camp of the season. */
export type CampForCheck = {
  id: number
  name: string
  startDate: string
  minAge?: number | null
  maxAge?: number | null
  spotsLeft: number | null
}

/** A child already on the account, and the camps they have a ticket for. */
export type SavedChild = { id: number; firstName: string; lastName: string; dateOfBirth: string; signedUpFor: number[] }

/** Whether a child is too young or too old on the camp's first day, and how old they'll be. */
export function ageProblem(camp: Pick<CampForCheck, 'startDate' | 'minAge' | 'maxAge'>, dateOfBirth: string): number | null {
  const age = ageOn(dateOfBirth, camp.startDate)
  return (camp.minAge != null && age < camp.minAge) || (camp.maxAge != null && age > camp.maxAge) ? age : null
}

export const validBirthday = (day: string, now = Date.now()) => {
  const d = new Date(`${day}T00:00:00.000Z`)
  return !Number.isNaN(d.getTime()) && d.getTime() <= now && d.getUTCFullYear() >= 1990
}

const sameChild = (c: { firstName: string; lastName: string; dateOfBirth: string }) =>
  [c.firstName, c.lastName].map((s) => s.trim().toLowerCase()).join(' ') + c.dateOfBirth.slice(0, 10)

/**
 * Checks a family's sign-up form and returns the problems by field name. Empty means it can be
 * saved. `saved` holds the children on this account only, so another family's child id is refused.
 */
export function signupErrors(
  v: SignupAnswers,
  t: SignupDictionary,
  ctx: { camps: CampForCheck[]; saved: SavedChild[]; now?: number },
): Record<string, string> {
  const now = ctx.now ?? Date.now()
  const errors: Record<string, string> = {}

  if (v.kids.length === 0) errors.kids = t.errNoKids
  if (v.kids.length > MAX_KIDS) errors.kids = fill(t.errTooManyKids, { n: MAX_KIDS })

  // Children on this form count together: two of them can't both take the last spot.
  const wanted = new Map<number, number>()
  for (const kid of v.kids) for (const id of kid.campIds) wanted.set(id, (wanted.get(id) ?? 0) + 1)
  const known = new Set(ctx.saved.map(sameChild))

  for (const kid of v.kids) {
    const at = (field: string) => fieldName(kid.key, field)
    const saved = kid.savedId != null ? ctx.saved.find((c) => c.id === kid.savedId) : null
    if (saved === undefined) {
      errors.kids = t.errUnknownKid
      continue
    }
    if (!saved) {
      for (const f of ['firstName', 'lastName', 'dateOfBirth'] as const) if (!kid[f]) errors[at(f)] = t.errRequired
      if (kid.dateOfBirth && !validBirthday(kid.dateOfBirth, now)) errors[at('dateOfBirth')] = t.errDate
      if (kid.firstName && kid.lastName && kid.dateOfBirth) {
        const who = sameChild(kid)
        if (known.has(who)) errors[at('firstName')] = fill(t.errKidTwice, { name: kid.firstName })
        known.add(who)
      }
    }

    const name = saved?.firstName || kid.firstName || t.thisChild
    const dob = saved?.dateOfBirth ?? (kid.dateOfBirth && !errors[at('dateOfBirth')] ? `${kid.dateOfBirth}T00:00:00.000Z` : '')
    const problems: string[] = []
    if (kid.campIds.length === 0) problems.push(t.errCamp)
    for (const id of kid.campIds) {
      const camp = ctx.camps.find((c) => c.id === id)
      if (!camp) {
        problems.push(t.errCamp)
        continue
      }
      const age = dob ? ageProblem(camp, dob) : null
      if (saved?.signedUpFor.includes(id)) problems.push(fill(t.errDuplicate, { name, camp: camp.name }))
      else if (campStarted(camp.startDate, now)) problems.push(fill(t.errCampStarted, { camp: camp.name }))
      else if (camp.spotsLeft === 0) problems.push(fill(t.errCampFull, { camp: camp.name }))
      else if (camp.spotsLeft != null && camp.spotsLeft < wanted.get(id)!)
        problems.push(fill(t.errCampSpots, { camp: camp.name, n: camp.spotsLeft }))
      else if (age != null) problems.push(fill(t.errAge, { camp: camp.name, name, min: camp.minAge ?? 0, max: camp.maxAge ?? '', age }))
    }
    if (problems.length) errors[at('camps')] = [...new Set(problems)].join(' ')
    for (const f of ['photos', 'video'] as const) if (kid[f] !== 'yes' && kid[f] !== 'no') errors[at(f)] = t.errConsent
  }

  for (const f of ['guardianName', 'guardianPhone', 'emergencyName', 'emergencyPhone', 'waiverName'] as const) {
    if (!v[f]) errors[f] = t.errRequired
  }
  if (v.waiverAgree !== 'on') errors.waiverAgree = t.errWaiver
  return errors
}
