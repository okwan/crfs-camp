import type { CollectionConfig } from 'payload'

import { anyone, isOrganizer } from '../access/roles'
import { youtubeId } from '../promo/youtube'
import { GROUPS } from '../admin/groups'

// Trailer, music videos and behind-the-scenes clips, embedded from YouTube.
export const Videos: CollectionConfig = {
  slug: 'videos',
  labels: { singular: 'Video', plural: 'Videos' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'kind', 'featured', 'order'],
    group: GROUPS.site,
    description: 'Paste a YouTube link. Turn on captions on YouTube so everyone can follow along.',
  },
  access: { read: anyone, create: isOrganizer, update: isOrganizer, delete: isOrganizer },
  defaultSort: 'order',
  fields: [
    { name: 'title', type: 'text', required: true, localized: true },
    {
      name: 'url',
      type: 'text',
      label: 'YouTube link',
      required: true,
      validate: (v: unknown) => Boolean(youtubeId(String(v ?? ''))) || 'Paste a YouTube link, like https://youtu.be/…',
    },
    { name: 'youtubeId', type: 'text', admin: { hidden: true } },
    {
      type: 'row',
      fields: [
        {
          name: 'kind',
          type: 'select',
          required: true,
          defaultValue: 'music',
          options: [
            { label: 'Trailer', value: 'trailer' },
            { label: 'Music video', value: 'music' },
            { label: 'Behind the scenes', value: 'bts' },
          ],
        },
        { name: 'order', type: 'number', defaultValue: 0 },
        {
          name: 'featured',
          type: 'checkbox',
          label: 'Feature on the home page',
          admin: { description: 'The first featured video shows on the home page.' },
        },
      ],
    },
    { name: 'description', type: 'textarea', localized: true, maxLength: 300 },
  ],
  hooks: {
    beforeChange: [
      ({ data }) => {
        if (data.url) data.youtubeId = youtubeId(data.url)
        return data
      },
    ],
  },
}
