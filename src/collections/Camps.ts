import type { CollectionConfig } from 'payload'

import { anyone, isOrganizer } from '../access/roles'

export const Camps: CollectionConfig = {
  slug: 'camps',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'season', 'startDate', 'endDate', 'price'],
    group: 'Camps',
  },
  access: {
    read: anyone,
    create: isOrganizer,
    update: isOrganizer,
    delete: isOrganizer,
  },
  defaultSort: 'startDate',
  fields: [
    { name: 'season', type: 'relationship', relationTo: 'seasons', required: true, index: true },
    { name: 'name', type: 'text', required: true, localized: true },
    { name: 'summary', type: 'textarea', localized: true },
    {
      type: 'row',
      fields: [
        { name: 'startDate', type: 'date', required: true },
        { name: 'endDate', type: 'date', required: true },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'minAge', type: 'number', min: 0 },
        { name: 'maxAge', type: 'number', min: 0 },
        {
          name: 'capacity',
          type: 'number',
          min: 0,
          admin: { description: 'Leave empty for no limit.' },
        },
      ],
    },
    {
      name: 'price',
      type: 'number',
      min: 0,
      admin: { description: 'Fee per camper in CAD, paid by e-transfer.' },
    },
    { name: 'location', type: 'text', localized: true },
    { name: 'description', type: 'richText', localized: true },
    {
      name: 'leaders',
      type: 'relationship',
      relationTo: 'users',
      hasMany: true,
      filterOptions: { role: { equals: 'leader' } },
    },
  ],
}
