import type { CollectionConfig } from 'payload'

import { anyone, isOrganizer } from '../access/roles'
import { GROUPS } from '../admin/groups'

const TIME = /^([01]?\d|2[0-3]):[0-5]\d$/
const timeField = (value: unknown, required: boolean) => {
  if (value == null || value === '') return required ? 'Enter a time like 09:00.' : true
  return TIME.test(String(value)) || 'Use the 24-hour clock, like 09:00 or 15:30.'
}

export const Camps: CollectionConfig = {
  slug: 'camps',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'season', 'startDate', 'endDate', 'price'],
    group: GROUPS.camps,
  },
  access: {
    read: anyone,
    create: isOrganizer,
    update: isOrganizer,
    delete: isOrganizer,
  },
  defaultSort: 'startDate',
  fields: [
    { name: 'season', type: 'relationship', relationTo: 'seasons', required: true, index: true },
    { name: 'name', type: 'text', required: true, localized: true },
    { name: 'summary', type: 'textarea', localized: true },
    {
      type: 'row',
      fields: [
        { name: 'startDate', type: 'date', required: true },
        { name: 'endDate', type: 'date', required: true },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'dailyStart',
          type: 'text',
          label: 'Starts each day at',
          defaultValue: '09:00',
          admin: { width: '50%', placeholder: '09:00' },
          validate: (v: unknown) => timeField(v, false),
        },
        {
          name: 'dailyEnd',
          type: 'text',
          label: 'Ends each day at',
          defaultValue: '13:00',
          admin: {
            width: '50%',
            placeholder: '13:00',
            description: 'Shown on the calendar, sign-up and tickets. 24-hour clock, like 13:00 for 1 p.m.',
          },
          validate: (v: unknown) => timeField(v, false),
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'minAge', type: 'number', min: 0 },
        { name: 'maxAge', type: 'number', min: 0 },
        {
          name: 'capacity',
          type: 'number',
          min: 0,
          admin: { description: 'Leave empty for no limit.' },
        },
      ],
    },
    {
      name: 'price',
      type: 'number',
      min: 0,
      admin: { description: 'Fee per camper in CAD, paid by e-transfer.' },
    },
    { name: 'location', type: 'text', localized: true },
    { name: 'description', type: 'richText', localized: true },
    {
      name: 'leaders',
      type: 'relationship',
      relationTo: 'users',
      hasMany: true,
      filterOptions: { role: { equals: 'leader' } },
    },
    {
      name: 'albumClosesOn',
      type: 'date',
      label: 'Photo album closes on',
      admin: {
        position: 'sidebar',
        description:
          'After this date families can no longer see or download this camp’s photos. Staff still can, and can delete them under Photos. Leave empty to keep the album open.',
      },
    },
    {
      name: 'emailParentsWhenAbsent',
      type: 'checkbox',
      label: 'Email parents when their child is marked absent',
      defaultValue: true,
      admin: {
        position: 'sidebar',
        description:
          'Sent once per child per day, 10 minutes after a leader marks them absent (so a wrong tap can be fixed first). Not sent for days already past.',
      },
    },
    {
      name: 'schedule',
      type: 'array',
      labels: { singular: 'Day', plural: 'Days' },
      admin: {
        description:
          'Day 1 is the first day of camp, so the schedule still works if you copy this camp to next year. ' +
          'Times use the 24-hour clock, like 09:00 or 15:30.',
        initCollapsed: true,
      },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'day', type: 'number', min: 1, required: true, admin: { width: '20%' } },
            {
              name: 'theme',
              type: 'text',
              localized: true,
              admin: { width: '80%', description: 'Optional, like “Welcome day” or “Showcase”.' },
            },
          ],
        },
        {
          name: 'items',
          type: 'array',
          labels: { singular: 'Activity', plural: 'Activities' },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'start',
                  type: 'text',
                  required: true,
                  admin: { width: '15%', placeholder: '09:00' },
                  validate: (v: unknown) => timeField(v, true),
                },
                {
                  name: 'end',
                  type: 'text',
                  admin: { width: '15%', placeholder: '10:30' },
                  validate: (v: unknown) => timeField(v, false),
                },
                { name: 'activity', type: 'text', localized: true, required: true, admin: { width: '40%' } },
                { name: 'place', type: 'text', localized: true, admin: { width: '30%' } },
              ],
            },
          ],
        },
      ],
    },
  ],
}
