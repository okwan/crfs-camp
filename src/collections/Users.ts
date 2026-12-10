import type { CollectionConfig } from 'payload'

import { hasRole, isOrganizer, isOrganizerField } from '../access/roles'

// Everyone who signs in: organizers (run the CMS), leaders (take attendance)
// and parents (sign up campers). Kids never have accounts.
// Google sign-in and emailed magic links for parents are added in a later step.
export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'name', 'role'],
  },
  auth: true,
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
      // The very first account becomes an organizer so someone can run the CMS.
      async ({ data, operation, req }) => {
        if (operation === 'create') {
          const { totalDocs } = await req.payload.count({ collection: 'users', overrideAccess: true })
          if (totalDocs === 0) data.role = 'organizer'
        }
        return data
      },
    ],
  },
}
