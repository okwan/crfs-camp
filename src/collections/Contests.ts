import type { CollectionConfig } from 'payload'

import { anyone, isOrganizer } from '../access/roles'
import { GROUPS } from '../admin/groups'

// One Build-A-Star contest per year, each with its own theme and dates.
export const Contests: CollectionConfig = {
  slug: 'contests',
  labels: { singular: 'Contest', plural: 'Contests' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'year', 'entriesOpen', 'entriesClose', 'votingOpens', 'votingCloses'],
    group: GROUPS.star,
    description: 'The newest contest whose entry dates have started is the one kids play.',
  },
  access: { read: anyone, create: isOrganizer, update: isOrganizer, delete: isOrganizer },
  defaultSort: '-year',
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'name', type: 'text', required: true, localized: true },
        { name: 'year', type: 'number', required: true },
      ],
    },
    {
      name: 'theme',
      type: 'text',
      localized: true,
      admin: { description: 'Optional, like “Stars of the ocean”. Shown to kids and given to the story writer.' },
    },
    {
      type: 'row',
      fields: [
        { name: 'entriesOpen', type: 'date', required: true, admin: { date: { pickerAppearance: 'dayAndTime' } } },
        { name: 'entriesClose', type: 'date', required: true, admin: { date: { pickerAppearance: 'dayAndTime' } } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'votingOpens', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime' } } },
        { name: 'votingCloses', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime' } } },
      ],
    },
    {
      name: 'generationsPerAccount',
      type: 'number',
      defaultValue: 10,
      min: 1,
      max: 50,
      admin: { description: 'How many star stories one family account can create. Keeps the AI bill small.' },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'votesPerAccount',
          type: 'number',
          defaultValue: 3,
          min: 1,
          max: 10,
          admin: { description: 'Votes each signed-in account gets while voting is open (at most one per star).' },
        },
        {
          name: 'resultsPublished',
          type: 'checkbox',
          defaultValue: false,
          label: 'Show the winners',
          admin: {
            description:
              'Tick after voting closes and you have checked the votes. Until then the site says the winners are coming soon.',
          },
        },
      ],
    },
  ],
}
