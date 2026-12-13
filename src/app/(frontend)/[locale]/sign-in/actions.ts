'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

import { siteOrigin } from '@/auth/google'
import { sendMagicLink } from '@/auth/magicLink'
import { allowEmailRequest } from '@/auth/rateLimit'
import { isValidEmail, normalizeEmail } from '@/auth/users'
import { defaultLocale, isLocale } from '@/i18n/config'
import config from '@/payload.config'

export async function requestSignInLink(formData: FormData) {
  const raw = String(formData.get('locale') ?? '')
  const locale = isLocale(raw) ? raw : defaultLocale
  const email = normalizeEmail(String(formData.get('email') ?? ''))

  if (!isValidEmail(email)) {
    redirect(`/${locale}/sign-in?${new URLSearchParams({ error: 'email', email })}`)
  }

  const payload = await getPayload({ config: await config })
  // Too many requests from one place: say "wait a minute", the same as a repeat request.
  const result = (await allowEmailRequest(payload, await headers()))
    ? await sendMagicLink(payload, { email, locale, origin: siteOrigin() })
    : { throttled: true, devLink: undefined }

  const params = new URLSearchParams({ sent: '1', email })
  if (result.throttled) params.set('throttled', '1')
  if (result.devLink) params.set('dev', result.devLink)
  redirect(`/${locale}/sign-in?${params}`)
}
