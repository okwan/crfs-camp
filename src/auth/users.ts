import 'server-only'

import crypto from 'node:crypto'
import type { Payload } from 'payload'

import type { Locale } from '@/i18n/config'
import type { User } from '@/payload-types'

export const normalizeEmail = (email: string) => email.trim().toLowerCase()

export const isValidEmail = (email: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254

/**
 * Emails listed in ORGANIZER_EMAILS (comma-separated) become organizers when they sign in with
 * Google or an email link. Lets a hosted site get its first real organizer without a password.
 */
const isListedOrganizer = (email: string) =>
  (process.env.ORGANIZER_EMAILS || '')
    .split(',')
    .map((e) => normalizeEmail(e))
    .includes(email)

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
  const existing = found.docs[0]
  if (existing) {
    if (existing.role !== 'organizer' && isListedOrganizer(email)) {
      return payload.update({
        collection: 'users',
        id: existing.id,
        overrideAccess: true,
        data: { role: 'organizer' },
      })
    }
    return existing
  }

  return payload.create({
    collection: 'users',
    overrideAccess: true,
    context: { fromPublicSignIn: true },
    data: {
      email,
      name: args.name,
      role: isListedOrganizer(email) ? 'organizer' : 'parent',
      preferredLanguage: args.locale,
      googleId: args.googleId,
      password: crypto.randomBytes(32).toString('base64url'),
    },
  })
}
