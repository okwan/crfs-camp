import { decodeIdToken } from 'arctic'
import { cookies } from 'next/headers'
import { siteUrl } from '@/auth/siteUrl'
import { NextResponse } from 'next/server'
import { getPayload } from 'payload'

import { hasRole } from '@/access/roles'
import { GOOGLE_COOKIES, GOOGLE_POPUP_CHANNEL, googleClient, googleEnabled } from '@/auth/google'
import { createSessionCookie } from '@/auth/session'
import { findOrCreateParent } from '@/auth/users'
import { defaultLocale, isLocale } from '@/i18n/config'
import config from '@/payload.config'

type GoogleClaims = { sub: string; email?: string; email_verified?: boolean; name?: string }

/**
 * The end of a pop-up sign-in: tell the CMS login page where to go, then close.
 * If the window can't close (some phones open pop-ups as tabs), it goes there itself.
 */
function popupFinish(to: string, ok: boolean) {
  const data = JSON.stringify({ ok, to }).replace(/</g, '\\u003c')
  const html = `<!doctype html><meta charset="utf-8"><title>CRFS</title><meta name="viewport" content="width=device-width">
<script>
var d=${data};
try{var c=new BroadcastChannel(${JSON.stringify(GOOGLE_POPUP_CHANNEL)});c.postMessage(d);c.close()}catch(e){}
try{window.close()}catch(e){}
setTimeout(function(){location.replace(d.to)},400);
</script>`
  return new NextResponse(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  })
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const jar = await cookies()
  const rawLocale = jar.get(GOOGLE_COOKIES.locale)?.value ?? ''
  const locale = isLocale(rawLocale) ? rawLocale : defaultLocale
  const toAdmin = jar.get(GOOGLE_COOKIES.next)?.value === 'admin'
  const popup = toAdmin && jar.get(GOOGLE_COOKIES.popup)?.value === '1'

  const go = (path: string, ok: boolean) => {
    const to = siteUrl(path, request)
    const response = popup ? popupFinish(to.toString(), ok) : NextResponse.redirect(to)
    // Clear the temporary Google cookies first: response.cookies rewrites every Set-Cookie
    // header, so a session cookie must be appended after it.
    for (const name of Object.values(GOOGLE_COOKIES)) response.cookies.delete(name)
    return response
  }
  const fail = () => go(toAdmin ? '/admin/login?google=failed' : `/${locale}/sign-in?error=google`, false)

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

  // From the CMS login page, organizers and leaders go straight into /admin. Anyone else
  // is still signed in (as a family), and My account says the CMS is for camp staff.
  const staff = hasRole(user, 'organizer', 'leader')
  const response = go(
    toAdmin && staff ? '/admin' : toAdmin ? `/${locale}/account?notice=no-admin` : `/${locale}/account`,
    true,
  )
  response.headers.append('Set-Cookie', await createSessionCookie(payload, user))
  return response
}
