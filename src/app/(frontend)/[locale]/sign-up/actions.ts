'use server'

import { redirect } from 'next/navigation'
import { getPayload, type Where } from 'payload'

import { getCurrentUser } from '@/auth/currentUser'
import { defaultLocale, isLocale } from '@/i18n/config'
import { getSignupDictionary } from '@/i18n/signup'
import config from '@/payload.config'
import type { Camper } from '@/payload-types'
import { sendTicketEmail } from '@/signup/emails'
import { campsWithSpots, getPublishedSeason, newTicketCode, signupWindow, withCampLock } from '@/signup/server'
import { signupErrors } from '@/signup/validate'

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

  // Camp
  const camps = await campsWithSpots(payload, window.season.id, locale)
  const camp = camps.find((c) => String(c.id) === v.campId) ?? null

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
  const alreadySignedUp =
    camp && existing
      ? (
          await payload.count({
            collection: 'registrations',
            where: {
              camp: { equals: camp.id },
              camper: { equals: existing.id },
              status: { not_equals: 'cancelled' },
            },
            overrideAccess: true,
          })
        ).totalDocs > 0
      : false
  const errors = signupErrors(v, t, { camp, existing, alreadySignedUp })
  const dob = existing?.dateOfBirth ?? `${v.dateOfBirth}T00:00:00.000Z`

  const settings = await payload.findGlobal({ slug: 'signup-settings', locale })
  if (!settings.waiverText?.trim()) return { errors, values: v, formError: t.waiverMissing }

  if (Object.keys(errors).length > 0) return { errors, values: v, formError: t.fixErrors }

  // Save everything in one step, holding the camp's place in line: families who submit at the same
  // moment are handled one after the other, so the last spot goes to one of them.
  const saved = await withCampLock(payload, camp!.id, async (req) => {
    const signedUp = (where: Where) =>
      payload.count({
        collection: 'registrations',
        where: { and: [{ camp: { equals: camp!.id } }, { status: { not_equals: 'cancelled' } }, where] },
        overrideAccess: true,
        req,
      })
    if (camp!.capacity != null && (await signedUp({})).totalDocs >= camp!.capacity) return { full: true as const }
    if (existing && (await signedUp({ camper: { equals: existing.id } })).totalDocs) return { duplicate: true as const }

    await payload.update({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      req,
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
          req,
          data: camperData,
        })
      : await payload.create({
          collection: 'campers',
          overrideAccess: true,
          req,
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
        req,
      })
      if (clash.totalDocs === 0) break
      code = newTicketCode()
    }

    await payload.create({
      collection: 'registrations',
      overrideAccess: true,
      req,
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
    return { code, camper }
  })
  if ('full' in saved) return { errors: { campId: t.errCampFull }, values: v, formError: t.fixErrors }
  if ('duplicate' in saved) return { errors: { camper: t.errDuplicate }, values: v, formError: t.fixErrors }
  const { code, camper } = saved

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
