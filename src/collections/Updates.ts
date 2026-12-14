import type { CollectionConfig } from 'payload'

import { anyone, isOrganizer } from '../access/roles'
import { notifyFamilies } from '../schedule/notify'
import { runInBackground } from '../server/background'
import { GROUPS } from '../admin/groups'

/** Schedule changes and news for families. Saving with "Email families" ticked sends it once. */
export const Updates: CollectionConfig = {
  slug: 'updates',
  labels: { singular: 'Update', plural: 'Updates' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'camps', 'urgent', 'notifiedAt', 'createdAt'],
    group: GROUPS.camps,
    description:
      'Posts on the schedule page. With “Email families” ticked, every family signed up for these camps gets an email once, in their language.',
  },
  access: {
    read: anyone,
    create: isOrganizer,
    update: isOrganizer,
    delete: isOrganizer,
  },
  defaultSort: '-createdAt',
  fields: [
    { name: 'title', type: 'text', required: true, localized: true },
    {
      name: 'body',
      type: 'textarea',
      required: true,
      localized: true,
      admin: { description: 'Leave a blank line between paragraphs.' },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'season',
          type: 'relationship',
          relationTo: 'seasons',
          required: true,
          index: true,
          // Default to the season families can see now.
          defaultValue: async ({ req }) => {
            const res = await req.payload.find({
              collection: 'seasons',
              where: { status: { equals: 'published' } },
              sort: '-year',
              limit: 1,
              depth: 0,
              req,
            })
            return res.docs[0]?.id
          },
        },
        {
          name: 'camps',
          type: 'relationship',
          relationTo: 'camps',
          hasMany: true,
          admin: { description: 'Leave empty for every camp in the season.' },
          filterOptions: ({ siblingData }) => {
            const season = (siblingData as { season?: number | { id: number } })?.season
            const id = season && typeof season === 'object' ? season.id : season
            return id ? { season: { equals: id } } : true
          },
        },
      ],
    },
    {
      name: 'urgent',
      type: 'checkbox',
      label: 'Important (highlighted, and the email subject says so)',
    },
    {
      name: 'emailFamilies',
      type: 'checkbox',
      label: 'Email families',
      defaultValue: true,
      admin: {
        description: 'Sends when you save. Editing later won’t send it again.',
        condition: (data) => !data?.notifiedAt,
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'notifiedAt',
          type: 'date',
          label: 'Emailed at',
          admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' }, condition: (d) => Boolean(d?.notifiedAt) },
        },
        {
          name: 'notifiedCount',
          type: 'number',
          label: 'Families emailed',
          admin: { readOnly: true, condition: (d) => Boolean(d?.notifiedAt) },
        },
      ],
    },
  ],
  hooks: {
    beforeChange: [
      ({ data, originalDoc, context }) => {
        if (context.fromNotifier) return data
        if (data.emailFamilies && !originalDoc?.notifiedAt) {
          data.notifiedAt = new Date().toISOString()
          context.sendUpdateEmails = true
        }
        return data
      },
    ],
    afterChange: [
      ({ doc, context, req }) => {
        if (!context.sendUpdateEmails) return doc
        const { payload } = req
        // Send after the save finishes, so organizers aren't kept waiting on a long list.
        runInBackground(
          async () => {
            const count = await notifyFamilies(payload, doc.id)
            await payload.update({
              collection: 'updates',
              id: doc.id,
              data: { notifiedCount: count },
              overrideAccess: true,
              context: { fromNotifier: true },
            })
          },
          (err) => payload.logger.error({ err }, 'Camp update emails failed'),
        )
        return doc
      },
    ],
  },
}
