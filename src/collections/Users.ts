import type { CollectionConfig } from 'payload'

import { hasRole, isOrganizer, isOrganizerField } from '../access/roles'

// Everyone who signs in: organizers (run the CMS), leaders (take attendance)
// and parents (sign up campers). Kids never have accounts.
// Parents sign in with Google or an emailed link (see src/auth); organizers can also use a password.
export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'name', 'role'],
  },
  auth: {
    // Stay signed in for 30 days.
    tokenExpiration: 60 * 60 * 24 * 30,
  },
  access: {
    // Only organizers and leaders can open the CMS at /admin.
    admin: ({ req: { user } }) => hasRole(user, 'organizer', 'leader'),
    create: isOrganizer,
    delete: isOrganizer,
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
    ],
  },
}
