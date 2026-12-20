import type { CollectionConfig } from 'payload'

import { anyone, isOrganizer } from '../access/roles'
import { GROUPS } from '../admin/groups'
import { CMS_OPTIONS } from '../star/unlocks'

const ymd = (iso: unknown) =>
  iso ? new Date(String(iso)).toLocaleDateString('en-CA', { timeZone: 'America/Vancouver' }) : ''

/**
 * One day of new star-profile items, the same for every child (not tied to attendance).
 * Items on a future day are locked until that day; items on no day are open from the start.
 */
export const DailyUnlocks: CollectionConfig = {
  slug: 'daily-unlocks',
  labels: { singular: 'Daily unlock', plural: 'Daily unlocks' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['unlocksOn', 'items', 'message'],
    group: GROUPS.star,
    description:
      'Each child has their own star profile. Pick a day and the items that unlock that day for every child. Items not on any day can be used from the start. Your message shows in that day’s report for parents.',
  },
  // Which items unlock when is no secret, and the site needs it before anyone signs in.
  access: { read: anyone, create: isOrganizer, update: isOrganizer, delete: isOrganizer },
  defaultSort: 'unlocksOn',
  hooks: {
    beforeChange: [
      ({ data }) => {
        data.title = ymd(data.unlocksOn)
        return data
      },
    ],
  },
  fields: [
    { name: 'title', type: 'text', admin: { hidden: true } },
    {
      name: 'unlocksOn',
      type: 'date',
      required: true,
      index: true,
      label: 'Unlocks on',
      admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'MMM d, yyyy' } },
    },
    {
      name: 'items',
      type: 'select',
      hasMany: true,
      required: true,
      label: 'Items that unlock',
      options: CMS_OPTIONS,
    },
    {
      name: 'message',
      type: 'textarea',
      localized: true,
      label: 'Message for parents',
      admin: { description: 'Optional, like “Today we learned our first dance!” Shown in every child’s report for this day.' },
    },
  ],
}
