import 'server-only'

import type { Payload } from 'payload'
import { getFieldsToSign, jwtSign } from 'payload'
import { addSessionToUser, generatePayloadCookie } from 'payload/shared'
import { createLocalReq } from 'payload'

import type { User } from '@/payload-types'

/**
 * Signs a user in without a password (after a magic link or Google sign-in) by creating
 * the same session and cookie that Payload's own login creates. The returned cookie
 * works for the public site and for /admin, and Payload's normal logout clears it.
 */
export async function createSessionCookie(payload: Payload, user: User): Promise<string> {
  const collectionConfig = payload.collections.users.config
  const req = await createLocalReq({}, payload)
  const typedUser = { ...user, collection: 'users' as const }

  const { sid } = await addSessionToUser({ collectionConfig, payload, req, user: typedUser })
  const fieldsToSign = getFieldsToSign({
    collectionConfig,
    email: user.email,
    sid,
    user: typedUser,
  })
  const { token } = await jwtSign({
    fieldsToSign,
    secret: payload.secret,
    tokenExpiration: collectionConfig.auth.tokenExpiration,
  })

  return generatePayloadCookie({
    collectionAuthConfig: collectionConfig.auth,
    cookiePrefix: payload.config.cookiePrefix,
    token,
  })
}
