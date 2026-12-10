'use server'

import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

import { getCurrentUser } from '@/auth/currentUser'
import { defaultLocale, isLocale } from '@/i18n/config'
import { fill, getSignupDictionary } from '@/i18n/signup'
import config from '@/payload.config'
import type { Camper } from '@/payload-types'
import { ageOn } from '@/signup/dates'
import { sendTicketEmail } from '@/signup/emails'
import { campsWithSpots, getPublishedSeason, newTicketCode, signupWindow } from '@/signup/server'

export type SignupState = {
  errors: Record<string, string>
  values: Record<string, string>
  formError?: string
}

const TEXT_FIELDS = [
  'campId',
  'camper',
  'firstName',
  'lastName',
  'dateOfBirth',
  'allergies',
  'medical',
  'supportNeeds',
  'guardianName',
  'guardianPhone',
  'emergencyName',
  'emergencyRelationship',
  'emergencyPhone',
  'photos',
  'video',
  'waiverAgree',
  'waiverName',
] as const

export async function submitSignup(_prev: SignupState, formData: FormData): Promise<SignupState> {
  const raw = String(formData.get('locale') ?? '')
  const locale = isLocale(raw) ? raw : defaultLocale
  const t = getSignupDictionary(locale)

  const v: Record<string, string> = {}
  for (const k of TEXT_FIELDS) v[k] = String(formData.get(k) ?? '').trim().slice(0, 2000)

  const user = await getCurrentUser()
  if (!user) redirect(`/${locale}/sign-in`)

  const payload = await getPayload({ config: await config })
  const season = await getPublishedSeason(payload, locale)
  const window = signupWindow(season)
  if (window.state !== 'open') redirect(`/${locale}/sign-up`)

  const errors: Record<string, string> = {}
  const need = (k: string) => {
    if (!v[k]) errors[k] = t.errRequired
  }

  // Camp
  const camps = await campsWithSpots(payload, window.season.id, locale)
  const camp = camps.find((c) => String(c.id) === v.campId)
  if (!camp) errors.campId = t.errCamp
  else if (camp.spotsLeft === 0) errors.campId = t.errCampFull

  // Camper: an existing child on this account, or a new one
  let existing: Camper | null = null
  if (v.camper && v.camper !== 'new') {
    const found = await payload.find({
      collection: 'campers',
      where: { id: { equals: Number(v.camper) }, guardian: { equals: user.id } },
      overrideAccess: true,
      limit: 1,
    })
    existing = found.docs[0] ?? null
    if (!existing) v.camper = 'new'
  }
  if (!existing) {
    need('firstName')
    need('lastName')
    need('dateOfBirth')
  }
  const dob = existing?.dateOfBirth ?? (v.dateOfBirth ? `${v.dateOfBirth}T00:00:00.000Z` : '')
  if (!existing && v.dateOfBirth) {
    const d = new Date(dob)
    if (Number.isNaN(d.getTime()) || d.getTime() > Date.now() || d.getUTCFullYear() < 1990) {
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
  if (camp && existing) {
    const dup = await payload.count({
      collection: 'registrations',
      where: {
        camp: { equals: camp.id },
        camper: { equals: existing.id },
        status: { not_equals: 'cancelled' },
      },
      overrideAccess: true,
    })
    if (dup.totalDocs > 0) errors.camper = t.errDuplicate
  }

  // Contacts, consent, waiver
  need('guardianName')
  need('guardianPhone')
  need('emergencyName')
  need('emergencyPhone')
  for (const k of ['photos', 'video']) if (v[k] !== 'yes' && v[k] !== 'no') errors[k] = t.errConsent
  if (v.waiverAgree !== 'on') errors.waiverAgree = t.errWaiver
  need('waiverName')

  const settings = await payload.findGlobal({ slug: 'signup-settings', locale })
  if (!settings.waiverText?.trim()) return { errors, values: v, formError: t.waiverMissing }

  if (Object.keys(errors).length > 0) return { errors, values: v, formError: t.fixErrors }

  // Save
  await payload.update({
    collection: 'users',
    id: user.id,
    overrideAccess: true,
    data: { name: v.guardianName, phone: v.guardianPhone },
  })

  const camperData = {
    allergies: v.allergies,
    medical: v.medical,
    supportNeeds: v.supportNeeds,
    emergencyContact: {
      name: v.emergencyName,
      relationship: v.emergencyRelationship,
      phone: v.emergencyPhone,
    },
  }
  const camper = existing
    ? await payload.update({
        collection: 'campers',
        id: existing.id,
        overrideAccess: true,
        data: camperData,
      })
    : await payload.create({
        collection: 'campers',
        overrideAccess: true,
        data: {
          ...camperData,
          guardian: user.id,
          firstName: v.firstName,
          lastName: v.lastName,
          dateOfBirth: dob,
        },
      })

  let code = newTicketCode()
  for (let i = 0; i < 3; i++) {
    const clash = await payload.count({
      collection: 'registrations',
      where: { ticketCode: { equals: code } },
      overrideAccess: true,
    })
    if (clash.totalDocs === 0) break
    code = newTicketCode()
  }

  await payload.create({
    collection: 'registrations',
    overrideAccess: true,
    data: {
      ticketCode: code,
      status: 'awaiting_payment',
      camper: camper.id,
      camp: camp!.id,
      guardian: user.id,
      fee: camp!.price ?? null,
      language: locale,
      consent: { photos: v.photos === 'yes', video: v.video === 'yes' },
      waiver: {
        signedName: v.waiverName,
        signedAt: new Date().toISOString(),
        version: settings.waiverVersion,
      },
    },
  })

  try {
    await sendTicketEmail(payload, {
      to: user.email,
      locale,
      code,
      camperName: camper.firstName,
      campName: camp!.name,
      startDate: camp!.startDate,
      endDate: camp!.endDate,
      fee: camp!.price,
      paymentEmail: settings.paymentEmail,
    })
  } catch (err) {
    payload.logger.error({ err, msg: `Ticket email failed for ${code}` })
  }

  redirect(`/${locale}/tickets/${code}?new=1`)
}
