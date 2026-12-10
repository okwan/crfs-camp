import type { CollectionConfig } from 'payload'

import { anyone, isOrganizer } from '../access/roles'

// Public images such as the camp poster and performer photos.
// Camp photo albums for families get their own private collection later.
export const Media: CollectionConfig = {
  slug: 'media',
  access: {
    read: anyone,
    create: isOrganizer,
    update: isOrganizer,
    delete: isOrganizer,
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
      localized: true,
    },
  ],
  upload: true,
}
