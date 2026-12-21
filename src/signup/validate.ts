import type { SignupDictionary } from '../i18n/signup'
import { fill } from '../i18n/signup'
import { ageOn, campStarted } from './dates'

/** What the sign-up checks need to know about the chosen camp. */
export type CampForCheck = {
  startDate: string
  minAge?: number | null
  maxAge?: number | null
  spotsLeft: number | null
}

/**
 * Checks a sign-up form's answers (already trimmed) and returns the problems by field. Empty means
 * it can be saved. `existing` is the date of birth of a child already on the account, when one was
 * picked; `alreadySignedUp` is true when that child already has a ticket for this camp.
 */
export function signupErrors(
  v: Record<string, string>,
  t: Pick<
    SignupDictionary,
    'errRequired' | 'errCamp' | 'errCampFull' | 'errCampStarted' | 'errCamperMix' | 'errDate' | 'errAge' | 'errDuplicate' | 'errConsent' | 'errWaiver'
  >,
  ctx: {
    camp: CampForCheck | null
    existing: { dateOfBirth: string } | null
    alreadySignedUp?: boolean
    now?: number
  },
): Record<string, string> {
  const { camp, existing } = ctx
  const now = ctx.now ?? Date.now()
  const errors: Record<string, string> = {}
  const need = (k: string) => {
    if (!v[k]) errors[k] = t.errRequired
  }

  if (!camp) errors.campId = t.errCamp
  else if (campStarted(camp.startDate, now)) errors.campId = t.errCampStarted
  else if (camp.spotsLeft === 0) errors.campId = t.errCampFull

  if (!existing) {
    need('firstName')
    need('lastName')
    need('dateOfBirth')
  }
  const dob = existing?.dateOfBirth ?? (v.dateOfBirth ? `${v.dateOfBirth}T00:00:00.000Z` : '')
  if (!existing && v.dateOfBirth) {
    const d = new Date(dob)
    if (Number.isNaN(d.getTime()) || d.getTime() > now || d.getUTCFullYear() < 1990) {
      errors.dateOfBirth = t.errDate
    }
  }
  if (camp && dob && !errors.dateOfBirth) {
    const age = ageOn(dob, camp.startDate)
    const tooYoung = camp.minAge != null && age < camp.minAge
    const tooOld = camp.maxAge != null && age > camp.maxAge
    if (tooYoung || tooOld) {
      errors[existing ? 'camper' : 'dateOfBirth'] = fill(t.errAge, {
        min: camp.minAge ?? 0,
        max: camp.maxAge ?? '',
        age,
      })
    }
  }
  if (camp && existing && ctx.alreadySignedUp) errors.camper = t.errDuplicate
  // The form only asks for a name when the child is new. A saved child plus a typed name means the
  // form was mixed up, and saving would overwrite the saved child's allergies and contacts.
  if (existing && (v.firstName || v.lastName || v.dateOfBirth)) errors.camper = t.errCamperMix

  need('guardianName')
  need('guardianPhone')
  need('emergencyName')
  need('emergencyPhone')
  for (const k of ['photos', 'video']) if (v[k] !== 'yes' && v[k] !== 'no') errors[k] = t.errConsent
  if (v.waiverAgree !== 'on') errors.waiverAgree = t.errWaiver
  need('waiverName')
  return errors
}
