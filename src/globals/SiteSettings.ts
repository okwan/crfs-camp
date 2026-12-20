import type { GlobalConfig } from 'payload'

import { anyone, isOrganizer } from '../access/roles'
import { GROUPS } from '../admin/groups'

// Contact and donation details shown in the app. Defaults come from the 2027 brief.
export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: 'Contact and donations',
  admin: { group: GROUPS.site },
  access: { read: anyone, update: isOrganizer },
  fields: [
    {
      type: 'group',
      name: 'contact',
      fields: [
        { name: 'campEmail', type: 'email', defaultValue: 'camp@crfsrichmond.ca' },
        { name: 'generalEmail', type: 'email', defaultValue: 'admin@crfsrichmond.ca' },
        { name: 'phone', type: 'text', defaultValue: '604-339-5901' },
        { name: 'website', type: 'text', defaultValue: 'https://crfsrichmond.ca' },
      ],
    },
    {
      type: 'group',
      name: 'donate',
      fields: [
        {
          name: 'eTransferEmail',
          type: 'email',
          admin: { description: 'Shown publicly for donations and camp fees.' },
        },
        {
          name: 'donationUrl',
          type: 'text',
          label: 'CRFS donation page URL',
          admin: { description: 'The “Donate on the CRFS website” button opens this page.' },
        },
        { name: 'cashChequeNote', type: 'textarea', localized: true },
      ],
    },
  ],
}
