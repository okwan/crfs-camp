import type { CollectionConfig } from 'payload'

import { anyone, isOrganizer } from '../access/roles'
import { GROUPS } from '../admin/groups'
import { copySeasonHandler } from '../admin/copySeason'

// One season per summer (2027, 2028, ...), so the app is reused every year.
export const Seasons: CollectionConfig = {
  slug: 'seasons',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'year', 'status'],
    group: GROUPS.camps,
  },
  endpoints: [{ path: '/:id/copy-to-next-year', method: 'post', handler: copySeasonHandler }],
  access: {
    read: anyone,
    create: isOrganizer,
    update: isOrganizer,
    delete: isOrganizer,
  },
  fields: [
    { name: 'name', type: 'text', required: true, localized: true },
    { name: 'year', type: 'number', required: true, unique: true, min: 2026 },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      options: [
        { label: 'Draft (hidden)', value: 'draft' },
        { label: 'Published', value: 'published' },
        { label: 'Archived', value: 'archived' },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'signupOpens', type: 'date' },
        { name: 'signupCloses', type: 'date' },
      ],
    },
    { name: 'poster', type: 'upload', relationTo: 'media' },
    // "Copy to next year" (src/components/admin/seasons).
    {
      name: 'copyToNextYear',
      type: 'ui',
      admin: { position: 'sidebar', components: { Field: '/components/admin/seasons/CopyToNextYear' } },
    },
  ],
}
