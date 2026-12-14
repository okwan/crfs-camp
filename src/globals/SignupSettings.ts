import type { GlobalConfig } from 'payload'

import { anyone, isOrganizer } from '../access/roles'
import { GROUPS } from '../admin/groups'

// Waiver wording and payment instructions shown in the sign-up form.
export const SignupSettings: GlobalConfig = {
  slug: 'signup-settings',
  label: 'Sign-up settings',
  admin: { group: GROUPS.signups },
  access: { read: anyone, update: isOrganizer },
  fields: [
    {
      name: 'waiverVersion',
      type: 'text',
      required: true,
      defaultValue: 'draft-1',
      admin: {
        description:
          'Change this whenever the waiver wording changes. Each sign-up records the version the parent agreed to.',
      },
    },
    {
      name: 'waiverText',
      type: 'textarea',
      localized: true,
      admin: { description: 'Separate paragraphs with a blank line.', rows: 14 },
    },
    {
      name: 'paymentEmail',
      type: 'email',
      admin: { description: 'Where families send camp fees by e-transfer.' },
    },
    {
      name: 'paymentNote',
      type: 'textarea',
      localized: true,
      admin: { description: 'Extra payment instructions, such as the deadline or the security answer.' },
    },
  ],
}
