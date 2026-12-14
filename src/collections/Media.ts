import type { CollectionConfig } from 'payload'

import { anyone, isOrganizer } from '../access/roles'
import { requireStorage } from '../storage/requireStorage'
import { GROUPS } from '../admin/groups'

// Public images such as the camp poster and performer photos.
// Camp photo albums for families are in the private Photos collection.
export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Picture', plural: 'Pictures (posters, team photos)' },
  admin: { group: GROUPS.site },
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
  upload: {
    staticDir: process.env.MEDIA_DIR || 'media',
    // Pictures only. Files are served from the site's own address, so an HTML or SVG file here
    // could run scripts for anyone who opens it.
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'],
    // Public pictures: let browsers and the CDN keep them for a day.
    modifyResponseHeaders: ({ headers }) => {
      headers.set('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800')
      return headers
    },
  },
}
