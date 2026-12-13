import type { CollectionConfig } from 'payload'

import { anyone, isOrganizer } from '../access/roles'
import { requireStorage } from '../storage/requireStorage'

// Public images such as the camp poster and performer photos.
// Camp photo albums for families are in the private Photos collection.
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
  hooks: { beforeOperation: [requireStorage] },
  // On a hosted site, keep files in the S3 bucket (S3_BUCKET) or point MEDIA_DIR at a persistent disk.
  upload: { staticDir: process.env.MEDIA_DIR || 'media' },
}
