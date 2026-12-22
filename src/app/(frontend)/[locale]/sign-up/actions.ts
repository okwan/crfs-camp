'use server'

import { redirect } from 'next/navigation'
import { getPayload, type PayloadRequest } from 'payload'

import { getCurrentUser } from '@/auth/currentUser'
import { defaultLocale, isLocale } from '@/i18n/config'
import { getSignupDictionary } from '@/i18n/signup'
import config from '@/payload.config'
import { sendOrderEmail, sendTicketEmail } from '@/signup/emails'
import { readSignupForm, totalFee } from '@/signup/form'
import { campsWithSpots, childrenOf, freeCode, getPublishedSeason, signupWindow, withCampLock } from '@/signup/server'
import { signupErrors } from '@/signup/validate'

export type SignupState = {
  /** What's wrong, by field name. */
  errors: Record<string, string>
  formError?: string
}

/** Signs up a family: every child on the form, each for the weeks chosen for them. All of it is saved, or none. */
export async function submitSignup(_prev: SignupState, formData: FormData): Promise<SignupState> {
  const raw = String(formData.get('locale') ?? '')
  const locale = isLocale(raw) ? raw : defaultLocale
  const t = getSignupDictionary(locale)
  const v = readSignupForm(formData)

  const user = await getCurrentUser()
  if (!user) redirect(`/${locale}/sign-in`)

  const payload = await getPayload({ config: await config })
  const season = await getPublishedSeason(payload, locale)
  const window = signupWindow(season)
  if (window.state !== 'open') redirect(`/${locale}/sign-up`)

  const check = async (req?: PayloadRequest) => {
    const camps = await campsWithSpots(payload, window.season.id, locale, req)
    const saved = await childrenOf(payload, user.id, req)
    return { camps, errors: signupErrors(v, t, { camps, saved }) }
  }

  const { errors } = await check()
  const settings = await payload.findGlobal({ slug: 'signup-settings', locale })
  if (!settings.waiverText?.trim()) return { errors, formError: t.waiverMissing }
  if (Object.keys(errors).length > 0) return { errors, formError: t.fixErrors }

  // Hold every chosen camp's place in line, then check again: families who submit at the same moment
  // are handled one after the other, so the last spot goes to one of them.
  const wanted = [...new Set(v.kids.flatMap((k) => k.campIds))]
  const saved = await withCampLock(payload, wanted, async (req) => {
    const now = await check(req)
    if (Object.keys(now.errors).length > 0) return { errors: now.errors }

    await payload.update({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      req,
      data: { name: v.guardianName, phone: v.guardianPhone },
    })

    const several = v.kids.reduce((n, k) => n + k.campIds.length, 0) > 1
    const orderCode = several ? await freeCode(payload, 'orderCode', req) : null
    const signedAt = new Date().toISOString()
    const signups = []
    for (const kid of v.kids) {
      const details = {
        allergies: kid.allergies,
        medical: kid.medical,
        supportNeeds: kid.supportNeeds,
        emergencyContact: {
          name: v.emergencyName,
          relationship: v.emergencyRelationship,
          phone: v.emergencyPhone,
        },
      }
      const camper =
        kid.savedId != null
          ? await payload.update({ collection: 'campers', id: kid.savedId, overrideAccess: true, req, data: details })
          : await payload.create({
              collection: 'campers',
              overrideAccess: true,
              req,
              data: {
                ...details,
                guardian: user.id,
                firstName: kid.firstName,
                lastName: kid.lastName,
                dateOfBirth: `${kid.dateOfBirth}T00:00:00.000Z`,
              },
            })
      for (const camp of now.camps.filter((c) => kid.campIds.includes(c.id))) {
        const code = await freeCode(payload, 'ticketCode', req)
        await payload.create({
          collection: 'registrations',
          overrideAccess: true,
          req,
          data: {
            ticketCode: code,
            orderCode,
            status: 'awaiting_payment',
            camper: camper.id,
            camp: camp.id,
            guardian: user.id,
            fee: camp.price ?? null,
            language: locale,
            consent: { photos: kid.photos === 'yes', video: kid.video === 'yes' },
            waiver: { signedName: v.waiverName, signedAt, version: settings.waiverVersion },
          },
        })
        signups.push({ code, camperName: camper.firstName, campName: camp.name, startDate: camp.startDate, endDate: camp.endDate, fee: camp.price })
      }
    }
    return { orderCode, signups }
  })
  if (!('signups' in saved) || !saved.signups) return { errors: saved.errors, formError: t.fixErrors }

  const { orderCode, signups } = saved
  const mail = { to: user.email, locale, paymentEmail: settings.paymentEmail }
  try {
    if (orderCode) await sendOrderEmail(payload, { ...mail, orderCode, items: signups, total: totalFee(signups.map((s) => s.fee)) })
    else await sendTicketEmail(payload, { ...mail, ...signups[0] })
  } catch (err) {
    payload.logger.error({ err, msg: `Ticket email failed for ${orderCode ?? signups[0].code}` })
  }

  redirect(orderCode ? `/${locale}/payments/${orderCode}?new=1` : `/${locale}/tickets/${signups[0].code}?new=1`)
}
