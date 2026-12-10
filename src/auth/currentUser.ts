import 'server-only'

import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'

import config from '@/payload.config'

/** The signed-in user on the public site. Ignores the CMS's dev auto-login, so sign-in can be tested locally. */
export async function getCurrentUser() {
  const payload = await getPayload({ config: await config })
  const headers = new Headers(await getHeaders())
  headers.set('DisableAutologin', 'true')
  const { user } = await payload.auth({ headers })
  return user
}
