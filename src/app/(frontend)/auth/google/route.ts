import { generateCodeVerifier, generateState } from 'arctic'
import { siteUrl } from '@/auth/siteUrl'
import { NextResponse } from 'next/server'

import { GOOGLE_COOKIES, googleClient, googleEnabled } from '@/auth/google'
import { defaultLocale, isLocale } from '@/i18n/config'

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: 60 * 10,
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const raw = url.searchParams.get('locale') ?? ''
  const locale = isLocale(raw) ? raw : defaultLocale

  if (!googleEnabled()) {
    return NextResponse.redirect(siteUrl(`/${locale}/sign-in`, request))
  }

  const state = generateState()
  const verifier = generateCodeVerifier()
  const authUrl = googleClient().createAuthorizationURL(state, verifier, ['openid', 'email', 'profile'])
  authUrl.searchParams.set('prompt', 'select_account')

  const response = NextResponse.redirect(authUrl)
  response.cookies.set(GOOGLE_COOKIES.state, state, cookieOptions)
  response.cookies.set(GOOGLE_COOKIES.verifier, verifier, cookieOptions)
  response.cookies.set(GOOGLE_COOKIES.locale, locale, cookieOptions)
  return response
}
