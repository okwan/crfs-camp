'use server'

import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

import { getCurrentUser } from '@/auth/currentUser'
import { defaultLocale, isLocale } from '@/i18n/config'
import config from '@/payload.config'

export async function cancelRegistration(formData: FormData) {
  const raw = String(formData.get('locale') ?? '')
  const locale = isLocale(raw) ? raw : defaultLocale
  const code = String(formData.get('code') ?? '')

  const user = await getCurrentUser()
  if (!user) redirect(`/${locale}/sign-in`)

  const payload = await getPayload({ config: await config })
  const found = await payload.find({
    collection: 'registrations',
    where: { ticketCode: { equals: code }, guardian: { equals: user.id } },
    overrideAccess: true,
    depth: 1,
    limit: 1,
  })
  const reg = found.docs[0]
  const camp = reg && typeof reg.camp === 'object' ? reg.camp : null
  // Families can cancel until camp starts. Paid sign-ups go to organizers for a refund.
  if (reg && reg.status !== 'cancelled' && camp && new Date(camp.startDate).getTime() > Date.now()) {
    await payload.update({
      collection: 'registrations',
      id: reg.id,
      overrideAccess: true,
      data: {
        status: 'cancelled',
        organizerNotes: [reg.organizerNotes, `Cancelled by family on ${new Date().toISOString().slice(0, 10)}${reg.status === 'paid' ? ' (was paid: refund needed)' : ''}`]
          .filter(Boolean)
          .join('\n'),
      },
    })
  }
  redirect(`/${locale}/tickets/${code}`)
}
