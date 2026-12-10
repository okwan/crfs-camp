import 'server-only'

import crypto from 'node:crypto'
import type { Payload } from 'payload'

import type { Locale } from '@/i18n/config'
import type { User } from '@/payload-types'

export const normalizeEmail = (email: string) => email.trim().toLowerCase()

export const isValidEmail = (email: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254

/** Finds a user by email, or creates a parent account. Passwordless users get an unusable random password. */
export async function findOrCreateParent(
  payload: Payload,
  args: { email: string; name?: string; locale: Locale; googleId?: string },
): Promise<User> {
  const email = normalizeEmail(args.email)
  const found = await payload.find({
    collection: 'users',
    where: { email: { equals: email } },
    limit: 1,
    overrideAccess: true,
  })
  if (found.docs[0]) return found.docs[0]

  return payload.create({
    collection: 'users',
    overrideAccess: true,
    context: { fromPublicSignIn: true },
    data: {
      email,
      name: args.name,
      role: 'parent',
      preferredLanguage: args.locale,
      googleId: args.googleId,
      password: crypto.randomBytes(32).toString('base64url'),
    },
  })
}
