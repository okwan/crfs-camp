import type { CollectionConfig } from 'payload'

import { anyone, isOrganizer } from '../access/roles'
import { GROUPS } from '../admin/groups'

// The official camp sponsors, shown with their logos on the Sponsor page.
export const Sponsors: CollectionConfig = {
  slug: 'sponsors',
  labels: { singular: 'Sponsor', plural: 'Camp sponsors' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'logo', 'gave', 'order', 'active'],
    group: GROUPS.site,
    description: 'Official camp sponsors, shown with their logos on the Sponsor page. Untick “Show on the site” to keep a sponsor for later years.',
  },
  access: { read: anyone, create: isOrganizer, update: isOrganizer, delete: isOrganizer },
  defaultSort: 'order',
  fields: [
    { name: 'name', type: 'text', required: true, admin: { description: 'Read out to screen readers in place of the logo.' } },
    {
      name: 'logo',
      type: 'upload',
      relationTo: 'media',
      admin: { description: 'A PNG with a clear background looks best. Without a logo, the name is shown.' },
    },
    { name: 'website', type: 'text', admin: { description: 'Optional. The logo links here.' } },
    {
      name: 'gave',
      type: 'text',
      label: 'What they gave',
      localized: true,
      maxLength: 80,
      admin: { description: 'Optional, a few words, e.g. “Team outfits” or “Lunch every Friday”.' },
    },
    {
      type: 'row',
      fields: [
        { name: 'order', type: 'number', defaultValue: 0, admin: { description: 'Lower numbers come first.' } },
        { name: 'active', type: 'checkbox', label: 'Show on the site', defaultValue: true },
      ],
    },
  ],
}
