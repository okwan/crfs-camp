import type { CollectionConfig } from 'payload'

import { hasRole, isOrganizer, organizerLeaderOrGuardian } from '../access/roles'
import { sendPaidEmail } from '../signup/emails'
import { GROUPS } from '../admin/groups'
import { exportSignups } from '../admin/signupSheet'

export const REGISTRATION_STATUSES = ['awaiting_payment', 'paid', 'cancelled'] as const

// One camper in one camp. Created by the public sign-up form; organizers mark it paid here.
export const Registrations: CollectionConfig = {
  slug: 'registrations',
  admin: {
    useAsTitle: 'ticketCode',
    defaultColumns: ['ticketCode', 'camper', 'camp', 'status', 'fee', 'createdAt'],
    group: GROUPS.signups,
    listSearchableFields: ['ticketCode'],
    description:
      'Each sign-up is one camper in one camp. When a family’s e-transfer arrives, find the reference code and set the status to Paid.',
  },
  access: {
    read: organizerLeaderOrGuardian((id) => ({ 'camp.leaders': { contains: id } })),
    // Families create sign-ups only through the sign-up form (server side), never the API.
    create: isOrganizer,
    update: isOrganizer,
    delete: isOrganizer,
  },
  endpoints: [{ path: '/export', method: 'get', handler: exportSignups }],
  defaultSort: '-createdAt',
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'ticketCode', type: 'text', required: true, unique: true, index: true, admin: { readOnly: true } },
        {
          name: 'status',
          type: 'select',
          required: true,
          defaultValue: 'awaiting_payment',
          options: [
            { label: 'Awaiting payment', value: 'awaiting_payment' },
            { label: 'Paid', value: 'paid' },
            { label: 'Cancelled', value: 'cancelled' },
          ],
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'camper', type: 'relationship', relationTo: 'campers', required: true, index: true },
        { name: 'camp', type: 'relationship', relationTo: 'camps', required: true, index: true },
      ],
    },
    { name: 'guardian', type: 'relationship', relationTo: 'users', required: true, index: true },
    {
      type: 'row',
      fields: [
        { name: 'fee', type: 'number', admin: { description: 'CAD, at the time of sign-up.' } },
        { name: 'paidAt', type: 'date', admin: { readOnly: true } },
      ],
    },
    {
      name: 'consent',
      type: 'group',
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'photos', type: 'checkbox', label: 'Photos allowed' },
            { name: 'video', type: 'checkbox', label: 'Video allowed' },
          ],
        },
      ],
    },
    {
      name: 'waiver',
      type: 'group',
      admin: { readOnly: true },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'signedName', type: 'text' },
            { name: 'signedAt', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime' } } },
            { name: 'version', type: 'text' },
          ],
        },
      ],
    },
    { name: 'language', type: 'select', options: ['en', 'zh'], defaultValue: 'en', admin: { readOnly: true } },
    {
      name: 'organizerNotes',
      type: 'textarea',
      // Staff notes stay out of the family's view of their own sign-up.
      access: { read: ({ req: { user } }) => hasRole(user, 'organizer', 'leader') },
      admin: { description: 'Private to staff. Families never see this.' },
    },
  ],
  hooks: {
    // Attendance marks belong to a sign-up, so they go with it.
    beforeDelete: [
      async ({ id, req }) => {
        await req.payload.delete({ collection: 'attendance', where: { registration: { equals: id } }, req })
      },
    ],
    beforeChange: [
      ({ data, originalDoc }) => {
        if (data.status === 'paid' && originalDoc?.status !== 'paid') data.paidAt = new Date().toISOString()
        if (data.status !== 'paid') data.paidAt = null
        return data
      },
    ],
    afterChange: [
      // Tell the family when an organizer marks the sign-up paid.
      async ({ doc, previousDoc, operation, req }) => {
        if (operation !== 'update' || doc.status !== 'paid' || previousDoc?.status === 'paid') return doc
        try {
          const full = await req.payload.findByID({
            collection: 'registrations',
            id: doc.id,
            depth: 1,
            locale: doc.language ?? 'en',
            overrideAccess: true,
            req,
          })
          const guardian = typeof full.guardian === 'object' ? full.guardian : null
          const camper = typeof full.camper === 'object' ? full.camper : null
          const camp = typeof full.camp === 'object' ? full.camp : null
          if (guardian && camper && camp) {
            await sendPaidEmail(req.payload, {
              to: guardian.email,
              locale: full.language === 'zh' ? 'zh' : 'en',
              code: full.ticketCode,
              camperName: camper.firstName,
              campName: camp.name,
              startDate: camp.startDate,
            })
          }
        } catch (err) {
          req.payload.logger.error({ err, msg: `Paid email failed for ${doc.ticketCode}` })
        }
        return doc
      },
    ],
  },
}
