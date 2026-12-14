import type { CollectionConfig, Where } from 'payload'

import { hasRole, isOrganizer, isOrganizerField } from '../access/roles'
import { sameLook } from '../star/pictures'
import { GROUPS } from '../admin/groups'

/**
 * A child's Build-A-Star entry, made under a parent's account. Public only once an organizer
 * approves it, and then only the star's name, story, portrait and the child's first name or nickname.
 */
export const Stars: CollectionConfig = {
  slug: 'stars',
  labels: { singular: 'Star', plural: 'Stars' },
  admin: {
    useAsTitle: 'starName',
    defaultColumns: ['starName', 'creatorName', 'status', 'votes', 'contest', 'updatedAt'],
    group: GROUPS.star,
    description: 'Open a star waiting for approval, check its picture and story, then press Approve or Not approved.',
    listSearchableFields: ['starName', 'creatorName'],
  },
  access: {
    read: ({ req: { user } }) => {
      if (hasRole(user, 'organizer')) return true
      const approved: Where = { status: { equals: 'approved' } }
      if (!user) return approved
      return { or: [approved, { guardian: { equals: user.id } }] } as Where
    },
    // Families create and change stars only through the game (server side).
    create: isOrganizer,
    update: isOrganizer,
    delete: ({ req: { user } }) => {
      if (hasRole(user, 'organizer')) return true
      return user ? ({ guardian: { equals: user.id } } as Where) : false
    },
  },
  hooks: {
    // A star's votes go with it.
    beforeDelete: [
      async ({ id, req }) => {
        await req.payload.delete({ collection: 'votes', where: { star: { equals: id } }, overrideAccess: true, req })
        await req.payload.delete({ collection: 'star-pictures', where: { star: { equals: id } }, overrideAccess: true, req })
      },
    ],
    // A new look makes the saved picture out of date: forget it, and the next view makes a new one.
    beforeChange: [
      ({ data, originalDoc, operation, context }) => {
        if (operation !== 'update' || context.pictureSaved || !originalDoc?.pictureAt || data.choices === undefined) return data
        if (!sameLook(data.choices, originalDoc.choices)) data.pictureAt = null
        return data
      },
    ],
  },
  defaultSort: '-updatedAt',
  fields: [
    // Picture, story and Approve / Not approved (src/components/admin/stars).
    { name: 'review', type: 'ui', admin: { components: { Field: '/components/admin/stars/StarReview' } } },
    {
      type: 'row',
      fields: [
        {
          name: 'status',
          type: 'select',
          required: true,
          defaultValue: 'draft',
          options: [
            { label: 'Draft (still playing)', value: 'draft' },
            { label: 'Waiting for approval', value: 'submitted' },
            { label: 'Approved (public)', value: 'approved' },
            { label: 'Not approved', value: 'rejected' },
          ],
          admin: { components: { Cell: '/components/admin/stars/StarStatusCell' } },
        },
        { name: 'contest', type: 'relationship', relationTo: 'contests', required: true, index: true },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'starName', type: 'text', required: true },
        { name: 'creatorName', type: 'text', required: true, label: 'Made by (first name or nickname)' },
      ],
    },
    { name: 'bioEn', type: 'textarea', label: 'Story (English)' },
    { name: 'bioZh', type: 'textarea', label: 'Story (Chinese)' },
    { name: 'catchphrase', type: 'text' },
    {
      name: 'choices',
      type: 'json',
      required: true,
      // What the child picked; the picture is drawn from it. Raw data, so kept out of sight.
      admin: { hidden: true },
    },
    // Details organizers rarely need sit in the side column.
    { name: 'generations', type: 'number', defaultValue: 0, admin: { readOnly: true, position: 'sidebar' } },
    {
      name: 'writtenBy',
      type: 'select',
      options: [
        { label: 'Claude (AI)', value: 'ai' },
        { label: 'Built-in story maker', value: 'builtin' },
      ],
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'parentConsentAt',
      type: 'date',
      access: { read: isOrganizerField },
      admin: { readOnly: true, position: 'sidebar', description: 'When the parent agreed to enter the star in the contest.' },
    },
    {
      name: 'guardian',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      admin: { readOnly: true, position: 'sidebar' },
      // Never shown publicly: only organizers and the family itself.
      access: {
        read: ({ req: { user }, doc }) =>
          hasRole(user, 'organizer') ||
          Boolean(user && doc && (typeof doc.guardian === 'object' ? doc.guardian?.id : doc.guardian) === user.id),
      },
    },
    {
      name: 'votes',
      type: 'number',
      defaultValue: 0,
      index: true,
      // Hidden from the public API so nobody can follow the count while voting is open.
      access: { read: isOrganizerField },
      admin: { readOnly: true, position: 'sidebar', description: 'Counted from the Votes list.' },
    },
    {
      name: 'pictureAt',
      type: 'date',
      label: 'Picture saved',
      admin: {
        readOnly: true,
        position: 'sidebar',
        description: 'When the gallery picture was saved. Made automatically the first time the family or an organizer opens the star.',
      },
    },
    {
      name: 'moderatorNote',
      type: 'text',
      access: { read: isOrganizerField },
      admin: { description: 'Private. Not shown to the family.' },
    },
  ],
}
