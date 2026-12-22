import type { CollectionConfig } from 'payload'

import { hasRole, isOrganizer, organizerLeaderOrGuardian } from '../access/roles'
import { sendPaidEmail } from '../signup/emails'
import { GROUPS } from '../admin/groups'
import { searchTextFor } from '../admin/signupSearch'
import { exportSignups } from '../admin/signupSheet'
import { markOrderPaid, orderPreview } from '../signup/orders'

export const REGISTRATION_STATUSES = ['awaiting_payment', 'paid', 'cancelled'] as const

// One camper in one camp. Created by the public sign-up form; organizers mark it paid here.
export const Registrations: CollectionConfig = {
  slug: 'registrations',
  labels: { singular: { en: 'Sign-up', zh: '报名' }, plural: { en: 'Sign-ups', zh: '报名' } },
  admin: {
    useAsTitle: 'ticketCode',
    defaultColumns: ['camper', 'guardian', 'camp', 'status', 'ticketCode', 'createdAt'],
    group: GROUPS.signups,
    listSearchableFields: ['searchText'],
    description:
      'Each sign-up is one child in one camp. When an e-transfer arrives, search for the parent’s name or the reference code and press Mark paid.',
    components: {
      beforeListTable: ['/components/admin/signups/StatusChips'],
    },
  },
  access: {
    read: organizerLeaderOrGuardian((id) => ({ 'camp.leaders': { contains: id } })),
    // Families create sign-ups only through the sign-up form (server side), never the API.
    create: isOrganizer,
    update: isOrganizer,
    delete: isOrganizer,
  },
  endpoints: [
    { path: '/export', method: 'get', handler: exportSignups },
    { path: '/:id/order', method: 'get', handler: orderPreview },
    { path: '/:id/order-paid', method: 'post', handler: markOrderPaid },
  ],
  defaultSort: '-createdAt',
  fields: [
    // What to look for, and a one-press Mark paid (src/components/admin/signups/PaymentBox).
    { name: 'paymentBox', type: 'ui', admin: { components: { Field: '/components/admin/signups/PaymentBox' } } },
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
          admin: { components: { Cell: '/components/admin/signups/StatusCell' } },
        },
      ],
    },
    {
      // Shared by the sign-ups a family sent on one form, for their one e-transfer (src/signup/orders.ts).
      name: 'orderCode',
      type: 'text',
      index: true,
      label: { en: 'Payment reference', zh: '付款参考编号' },
      admin: {
        readOnly: true,
        condition: (d) => Boolean(d?.orderCode),
        description: 'This family pays for several sign-ups with one e-transfer. Look for this reference.',
      },
    },
    {
      type: 'row',
      fields: [
        { name: 'camper', label: { en: 'Child', zh: '孩子' }, type: 'relationship', relationTo: 'campers', required: true, index: true },
        { name: 'camp', type: 'relationship', relationTo: 'camps', required: true, index: true },
      ],
    },
    { name: 'guardian', label: { en: 'Parent', zh: '家长' }, type: 'relationship', relationTo: 'users', required: true, index: true },
    {
      type: 'row',
      fields: [
        { name: 'fee', type: 'number', admin: { description: 'CAD, at the time of sign-up.' } },
        { name: 'paidAt', type: 'date', admin: { readOnly: true } },
        {
          // Cancelled after paying: empty means the refund still has to be sent (the home page counts these).
          name: 'refundedAt',
          type: 'date',
          label: { en: 'Refunded on', zh: '退款日期' },
          admin: { condition: (d) => d?.status === 'cancelled' && Boolean(d?.paidAt) },
        },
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
      // Filled in automatically so the list's search finds a sign-up by any of these.
      name: 'searchText',
      type: 'text',
      label: { en: 'name, email or ticket', zh: '姓名、邮箱或票号' },
      admin: { hidden: true },
      access: { read: ({ req: { user } }) => hasRole(user, 'organizer', 'leader') },
    },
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
      async ({ data, originalDoc, req }) => {
        data.searchText = await searchTextFor(req.payload, { ...originalDoc, ...data }, req)
        const status = data.status ?? originalDoc?.status
        if (status === 'paid' && originalDoc?.status !== 'paid') data.paidAt = new Date().toISOString()
        // A cancelled sign-up keeps its paid date: that's how a refund that's owed is found.
        if (status === 'awaiting_payment') data.paidAt = null
        if (status !== 'cancelled') data.refundedAt = null
        return data
      },
    ],
    afterChange: [
      // Tell the family when an organizer marks the sign-up paid.
      async ({ doc, previousDoc, operation, req }) => {
        if (operation !== 'update' || doc.status !== 'paid' || previousDoc?.status === 'paid') return doc
        // Several marked paid together get one email instead (src/signup/orders.ts).
        if (req.context.orderPaid) return doc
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
