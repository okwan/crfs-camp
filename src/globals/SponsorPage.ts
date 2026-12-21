import type { GlobalConfig } from 'payload'

import { anyone, isOrganizer } from '../access/roles'
import { GROUPS } from '../admin/groups'

// The words and photos on the public Sponsor page. The sponsor logos are in the Camp sponsors list.
export const SponsorPage: GlobalConfig = {
  slug: 'sponsor-page',
  label: 'Sponsor page',
  admin: { group: GROUPS.site },
  access: { read: anyone, update: isOrganizer },
  fields: [
    {
      name: 'intro',
      type: 'textarea',
      localized: true,
      maxLength: 400,
      admin: { description: 'One or two sentences at the top of the page.' },
    },
    {
      name: 'ways',
      type: 'array',
      label: 'Things to sponsor',
      labels: { singular: 'Thing to sponsor', plural: 'Things to sponsor' },
      maxRows: 8,
      admin: { description: 'Drag to change the order. Each one gets its own card with photos.' },
      fields: [
        { name: 'title', type: 'text', required: true, localized: true, maxLength: 60 },
        { name: 'body', type: 'textarea', label: 'What it pays for', localized: true, maxLength: 500 },
        {
          name: 'cost',
          type: 'text',
          label: 'Price or goal',
          localized: true,
          maxLength: 60,
          admin: { description: 'Optional, e.g. “$500 for the season”.' },
        },
        {
          name: 'photos',
          type: 'upload',
          relationTo: 'media',
          hasMany: true,
          maxRows: 6,
          admin: { description: 'Up to 6. The first one is the big one.' },
        },
      ],
    },
  ],
}
