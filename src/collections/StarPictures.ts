import type { CollectionConfig } from 'payload'

import { isOrganizer } from '../access/roles'

/**
 * One saved picture per star, made in the family's or an organizer's browser the first time the
 * 3D star is drawn. Gallery visitors then load this small image instead of drawing every
 * star in 3D on their phone. Read and written only through /[locale]/star/[id]/picture.
 */
export const StarPictures: CollectionConfig = {
  slug: 'star-pictures',
  labels: { singular: 'Star picture', plural: 'Star pictures' },
  admin: { hidden: true },
  access: {
    read: isOrganizer,
    create: () => false,
    update: () => false,
    delete: isOrganizer,
  },
  fields: [
    { name: 'star', type: 'relationship', relationTo: 'stars', required: true, unique: true, index: true },
    { name: 'type', type: 'select', required: true, options: ['image/webp', 'image/png'] },
    /** The image, base64: a few tens of kilobytes, at most MAX_PICTURE_BYTES (300 KB) before encoding. */
    { name: 'data', type: 'textarea', required: true, maxLength: 410_000 },
  ],
}
