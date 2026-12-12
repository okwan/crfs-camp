import { decodeIdToken } from 'arctic'
import { cookies } from 'next/headers'
import { siteUrl } from '@/auth/siteUrl'
import { NextResponse } from 'next/server'
import { getPayload } from 'payload'

import { GOOGLE_COOKIES, googleClient, googleEnabled } from '@/auth/google'
import { createSessionCookie } from '@/auth/session'
import { findOrCreateParent } from '@/auth/users'
import { defaultLocale, isLocale } from '@/i18n/config'
import config from '@/payload.config'

type GoogleClaims = { sub: string; email?: string; email_verified?: boolean; name?: string }

export async function GET(request: Request) {
  const url = new URL(request.url)
  const jar = await cookies()
  const rawLocale = jar.get(GOOGLE_COOKIES.locale)?.value ?? ''
  const locale = isLocale(rawLocale) ? rawLocale : defaultLocale
  const fail = () => NextResponse.redirect(siteUrl(`/${locale}/sign-in?error=google`, request))

  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  const savedState = jar.get(GOOGLE_COOKIES.state)?.value
  const verifier = jar.get(GOOGLE_COOKIES.verifier)?.value
  if (!googleEnabled() || !code || !state || !verifier || state !== savedState) return fail()

  let claims: GoogleClaims
  try {
    const tokens = await googleClient().validateAuthorizationCode(code, verifier)
    claims = decodeIdToken(tokens.idToken()) as GoogleClaims
  } catch {
    return fail()
  }
  if (!claims.email || claims.email_verified !== true) return fail()

  const payload = await getPayload({ config: await config })
  let user = await findOrCreateParent(payload, {
    email: claims.email,
    name: claims.name,
    locale,
    googleId: claims.sub,
  })
  if (!user.googleId) {
    user = await payload.update({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      data: { googleId: claims.sub, name: user.name || claims.name },
    })
  }

  const response = NextResponse.redirect(siteUrl(`/${locale}/account`, request))
  // Clear the temporary Google cookies first: response.cookies rewrites every Set-Cookie
  // header, so the session cookie must be appended after it.
  for (const name of Object.values(GOOGLE_COOKIES)) response.cookies.delete(name)
  response.headers.append('Set-Cookie', await createSessionCookie(payload, user))
  return response
}
