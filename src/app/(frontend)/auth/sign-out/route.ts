import { siteUrl } from '@/auth/siteUrl'
import { NextResponse } from 'next/server'
import { createLocalReq, getPayload, logoutOperation } from 'payload'
import { generateExpiredPayloadCookie } from 'payload/shared'

import { defaultLocale, isLocale } from '@/i18n/config'
import config from '@/payload.config'

export async function POST(request: Request) {
  const form = await request.formData()
  const raw = String(form.get('locale') ?? '')
  const locale = isLocale(raw) ? raw : defaultLocale

  const payload = await getPayload({ config: await config })
  const headers = new Headers(request.headers)
  headers.set('DisableAutologin', 'true')
  const { user } = await payload.auth({ headers })
  if (user) {
    try {
      const req = await createLocalReq({ user }, payload)
      await logoutOperation({ collection: payload.collections.users, req })
    } catch (err) {
      payload.logger.warn({ err, msg: 'Sign-out could not end the server session' })
    }
  }

  const response = NextResponse.redirect(siteUrl(`/${locale}`, request), 303)
  response.headers.append(
    'Set-Cookie',
    generateExpiredPayloadCookie({
      collectionAuthConfig: payload.collections.users.config.auth,
      cookiePrefix: payload.config.cookiePrefix,
    }),
  )
  return response
}
