import type { CollectionBeforeChangeHook, CollectionConfig } from 'payload'
import { APIError, Forbidden } from 'payload'

import { hasRole, isOrganizer, isOrganizerField } from '../access/roles'
import { allowEmailRequest } from '../auth/rateLimit'
import { eraseFamily, erasePreview } from '../admin/eraseFamily'
import { GROUPS } from '../admin/groups'
import { refreshSearchAfter } from '../admin/signupSearch'

/** True when the site runs on HTTPS, so the sign-in cookie is marked Secure. */
export const secureCookies = (url = process.env.NEXT_PUBLIC_SERVER_URL || '', vercel = process.env.VERCEL) =>
  Boolean(vercel) || url.startsWith('https://')

/**
 * Only organizers can change an account's email address. Sign-in (Google or an emailed link) finds
 * accounts by email, so a parent who could set their address to someone else's would be handed that
 * person's sign-in later, with their own session still open on the account.
 */
export const keepOwnEmail: CollectionBeforeChangeHook = ({ data, operation, originalDoc, req }) => {
  if (operation !== 'update' || !req.user || hasRole(req.user, 'organizer')) return data
  if (typeof data.email === 'string' && data.email.trim().toLowerCase() !== String(originalDoc?.email ?? '').toLowerCase()) {
    throw new Forbidden(req.t)
  }
  return data
}

// Everyone who signs in: organizers (run the CMS), leaders (take attendance)
// and parents (sign up campers). Kids never have accounts.
// Parents sign in with Google or an emailed link (see src/auth); organizers can also use a password.
export const Users: CollectionConfig = {
  slug: 'users',
  endpoints: [{ path: '/:id/erase-preview', method: 'get', handler: erasePreview('users') }],
  admin: {
    useAsTitle: 'email',
    group: GROUPS.site,
    defaultColumns: ['email', 'name', 'role'],
  },
  auth: {
    // Stay signed in for 30 days.
    tokenExpiration: 60 * 60 * 24 * 30,
    // Session cookie only over HTTPS on a hosted site (local http://localhost keeps working).
    cookies: { secure: secureCookies() },
  },
  access: {
    // Only organizers and leaders can open the CMS at /admin.
    admin: ({ req: { user } }) => hasRole(user, 'organizer', 'leader'),
    create: isOrganizer,
    delete: isOrganizer,
    // Unlocking an account after too many wrong passwords is for organizers only. By default any
    // signed-in person could, which would let someone keep guessing a password without limit.
    unlock: isOrganizer,
    read: ({ req: { user } }) => {
      if (hasRole(user, 'organizer')) return true
      if (user) return { id: { equals: user.id } }
      return false
    },
    update: ({ req: { user } }) => {
      if (hasRole(user, 'organizer')) return true
      if (user) return { id: { equals: user.id } }
      return false
    },
  },
  fields: [
    { name: 'eraseBox', type: 'ui', admin: { position: 'sidebar', components: { Field: '/components/admin/people/EraseBox' } } },
    { name: 'name', type: 'text' },
    { name: 'phone', type: 'text' },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'parent',
      saveToJWT: true,
      access: { update: isOrganizerField },
      options: [
        { label: 'Organizer', value: 'organizer' },
        { label: 'Leader', value: 'leader' },
        { label: 'Parent or guardian', value: 'parent' },
      ],
    },
    {
      name: 'googleId',
      type: 'text',
      index: true,
      admin: { readOnly: true, description: 'Set when this person signs in with Google.' },
      access: { update: () => false },
    },
    // One-time sign-in link state. Hidden from the API and the CMS.
    { name: 'loginTokenHash', type: 'text', hidden: true },
    { name: 'loginTokenExpires', type: 'date', hidden: true },
    { name: 'loginTokenSentAt', type: 'date', hidden: true },
    {
      name: 'preferredLanguage',
      type: 'select',
      defaultValue: 'en',
      options: [
        { label: 'English', value: 'en' },
        { label: '简体中文', value: 'zh' },
      ],
    },
  ],
  hooks: {
    beforeDelete: [eraseFamily],
    // Keep this person's sign-ups findable by their current name, email and phone.
    afterChange: [refreshSearchAfter('guardian', ['name', 'email', 'phone'])],
    // Payload's "forgot password" email gets the same per-address limit as sign-in links.
    beforeOperation: [
      async ({ args, operation, req }) => {
        if (operation === 'forgotPassword' && !(await allowEmailRequest(req.payload, req.headers))) {
          throw new APIError('Too many requests. Please try again in a few minutes.', 429)
        }
        return args
      },
    ],
    beforeChange: [
      // The very first account made in the CMS becomes an organizer so someone can run it.
      // Accounts made by public sign-in (Google, email link) always stay parents.
      async ({ context, data, operation, req }) => {
        if (operation === 'create' && !context.fromPublicSignIn) {
          const { totalDocs } = await req.payload.count({ collection: 'users', overrideAccess: true })
          if (totalDocs === 0) data.role = 'organizer'
        }
        return data
      },
      keepOwnEmail,
    ],
  },
}
