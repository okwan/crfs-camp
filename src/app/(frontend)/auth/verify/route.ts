import { siteUrl } from '@/auth/siteUrl'
import { NextResponse } from 'next/server'
import { getPayload } from 'payload'

import { createSessionCookie } from '@/auth/session'
import { redeemMagicLink } from '@/auth/magicLink'
import { defaultLocale, isLocale } from '@/i18n/config'
import config from '@/payload.config'

// The emailed link opens a page with a "Sign in" button that posts here. Using POST means
// email scanners that open links can't use up the one-time token.
export async function POST(request: Request) {
  const form = await request.formData()
  const email = String(form.get('email') ?? '')
  const token = String(form.get('token') ?? '')
  const rawLocale = String(form.get('locale') ?? '')
  const locale = isLocale(rawLocale) ? rawLocale : defaultLocale

  const payload = await getPayload({ config: await config })
  const user = email && token ? await redeemMagicLink(payload, { email, token }) : null

  if (!user) {
    return NextResponse.redirect(siteUrl(`/${locale}/sign-in?error=link`, request), 303)
  }

  const response = NextResponse.redirect(siteUrl(`/${locale}/account`, request), 303)
  response.headers.append('Set-Cookie', await createSessionCookie(payload, user))
  return response
}
