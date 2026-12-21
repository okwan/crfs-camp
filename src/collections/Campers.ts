import type { CollectionConfig, Where } from 'payload'

import { hasRole, isOrganizer, isOrganizerField } from '../access/roles'
import { eraseChild, erasePreview } from '../admin/eraseFamily'
import { GROUPS } from '../admin/groups'
import { refreshSearchAfter } from '../admin/signupSearch'

// A child, owned by their parent or guardian's account. Kids never sign in.
export const Campers: CollectionConfig = {
  slug: 'campers',
  endpoints: [{ path: '/:id/erase-preview', method: 'get', handler: erasePreview('campers') }],
  admin: {
    useAsTitle: 'fullName',
    defaultColumns: ['fullName', 'dateOfBirth', 'guardian'],
    group: GROUPS.signups,
  },
  access: {
    // Leaders can read campers in camps they lead (see Registrations), via the CMS.
    read: async ({ req }) => {
      const { user } = req
      if (!user) return false
      if (hasRole(user, 'organizer')) return true
      if (hasRole(user, 'leader')) {
        const regs = await req.payload.find({
          collection: 'registrations',
          where: { 'camp.leaders': { contains: user.id } },
          depth: 0,
          limit: 1000,
          overrideAccess: true,
          select: { camper: true },
        })
        const ids = regs.docs.map((r) => (typeof r.camper === 'object' ? r.camper.id : r.camper))
        return { or: [{ id: { in: ids } }, { guardian: { equals: user.id } }] } as Where
      }
      return { guardian: { equals: user.id } } as Where
    },
    create: isOrganizer,
    update: ({ req: { user } }) => {
      if (!user) return false
      if (hasRole(user, 'organizer')) return true
      return { guardian: { equals: user.id } }
    },
    delete: isOrganizer,
  },
  fields: [
    { name: 'eraseBox', type: 'ui', admin: { position: 'sidebar', components: { Field: '/components/admin/people/EraseBox' } } },
    // Parents can edit their child's details but not move the child to another account.
    {
      name: 'guardian',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      access: { update: isOrganizerField },
    },
    {
      type: 'row',
      fields: [
        { name: 'firstName', type: 'text', required: true },
        { name: 'lastName', type: 'text', required: true },
      ],
    },
    {
      name: 'fullName',
      type: 'text',
      admin: { hidden: true },
      hooks: {
        beforeChange: [
          ({ siblingData }) => `${siblingData.firstName ?? ''} ${siblingData.lastName ?? ''}`.trim(),
        ],
      },
    },
    { name: 'dateOfBirth', type: 'date', required: true, admin: { date: { pickerAppearance: 'dayOnly' } } },
    { name: 'allergies', type: 'textarea' },
    { name: 'medical', type: 'textarea', label: 'Medical notes and medication' },
    { name: 'supportNeeds', type: 'textarea', label: 'Support needs' },
    // The child's own star (their profile picture on the site), made by the family under My account.
    // Kept apart from Build-A-Star contest stars: never public, never in the gallery.
    { name: 'avatar', type: 'json', admin: { hidden: true } },
    {
      name: 'avatarSavedAt',
      type: 'date',
      label: 'Star profile saved',
      admin: {
        readOnly: true,
        position: 'sidebar',
        description: 'When the family last saved this child’s star profile on the site.',
      },
    },
    {
      name: 'emergencyContact',
      type: 'group',
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'name', type: 'text', required: true },
            { name: 'relationship', type: 'text' },
            { name: 'phone', type: 'text', required: true },
          ],
        },
      ],
    },
  ],
  hooks: {
    beforeDelete: [eraseChild],
    // Keep this child's sign-ups findable by their current name.
    afterChange: [refreshSearchAfter('camper', ['firstName', 'lastName'])],
  },
}
