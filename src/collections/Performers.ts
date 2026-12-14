import type { CollectionConfig } from 'payload'

import { anyone, isOrganizer } from '../access/roles'
import { GROUPS } from '../admin/groups'

// The performance team shown on the home and Watch pages.
export const Performers: CollectionConfig = {
  slug: 'performers',
  labels: { singular: 'Performer', plural: 'Performance team' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'role', 'order', 'active'],
    group: GROUPS.site,
    description: 'The performance team on the home and Watch pages. Untick “Show on the site” to keep someone for later years.',
  },
  access: { read: anyone, create: isOrganizer, update: isOrganizer, delete: isOrganizer },
  defaultSort: 'order',
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'name', type: 'text', required: true },
        {
          name: 'role',
          type: 'select',
          required: true,
          options: [
            { label: 'Dancer', value: 'dancer' },
            { label: 'Singer', value: 'singer' },
            { label: 'Actor', value: 'actor' },
            { label: 'Musician', value: 'musician' },
            { label: 'Director', value: 'director' },
          ],
        },
      ],
    },
    { name: 'bio', type: 'textarea', localized: true, maxLength: 400 },
    { name: 'photo', type: 'upload', relationTo: 'media' },
    {
      type: 'row',
      fields: [
        { name: 'order', type: 'number', defaultValue: 0, admin: { description: 'Lower numbers come first.' } },
        { name: 'active', type: 'checkbox', label: 'Show on the site', defaultValue: true },
      ],
    },
  ],
}
