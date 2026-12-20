import type { CollectionConfig, Where } from 'payload'

import { hasRole, isOrganizer } from '../access/roles'
import { GROUPS } from '../admin/groups'

export const ATTENDANCE_STATUSES = ['present', 'late', 'absent'] as const
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number]

/** A time of day as written on the paper sheet, 24-hour HH:MM. */
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
const validTime = (v: unknown) => !v || TIME_RE.test(String(v)) || 'Use HH:MM, like 09:05 or 13:00.'

/**
 * One camper on one camp day. Leaders mark it from the roll-call page on their phone;
 * organizers can correct it here.
 */
export const Attendance: CollectionConfig = {
  slug: 'attendance',
  labels: { singular: 'Attendance mark', plural: 'Attendance' },
  admin: {
    useAsTitle: 'date',
    defaultColumns: ['date', 'camper', 'camp', 'status', 'markedBy', 'updatedAt'],
    group: GROUPS.signups,
    // Leaders take attendance on the site; the raw marks stay out of the menu.
    hidden: true,
    description: 'Leaders take attendance on the site under My account → Take attendance.',
  },
  access: {
    read: ({ req: { user } }) => {
      if (!user) return false
      if (hasRole(user, 'organizer')) return true
      if (hasRole(user, 'leader')) return { 'camp.leaders': { contains: user.id } } as Where
      return false
    },
    // Leaders write through the roll-call page (server side, with its own checks).
    create: isOrganizer,
    update: isOrganizer,
    delete: isOrganizer,
  },
  defaultSort: '-date',
  indexes: [{ fields: ['registration', 'date'], unique: true }],
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'date',
          type: 'text',
          required: true,
          index: true,
          admin: { description: 'Camp day, YYYY-MM-DD (Vancouver time).' },
          validate: (v: unknown) =>
            /^\d{4}-\d{2}-\d{2}$/.test(String(v ?? '')) || 'Use YYYY-MM-DD.',
        },
        {
          name: 'status',
          type: 'select',
          required: true,
          options: [
            { label: 'Present', value: 'present' },
            { label: 'Late', value: 'late' },
            { label: 'Absent', value: 'absent' },
          ],
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'registration',
          type: 'relationship',
          relationTo: 'registrations',
          required: true,
          index: true,
        },
        { name: 'camp', type: 'relationship', relationTo: 'camps', required: true, index: true },
        { name: 'camper', type: 'relationship', relationTo: 'campers', required: true },
      ],
    },
    {
      type: 'collapsible',
      label: 'Paper sign-in sheet',
      admin: {
        initCollapsed: false,
        description:
          'Copied from the sheet parents sign at drop-off and pick-up. The paper sheet is the signed record; keep it.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'dropOffTime', type: 'text', label: 'Drop-off time', validate: validTime, admin: { placeholder: '09:05', width: '25%' } },
            { name: 'dropOffBy', type: 'text', label: 'Signed in by', maxLength: 80, admin: { width: '25%' } },
            { name: 'pickUpTime', type: 'text', label: 'Pick-up time', validate: validTime, admin: { placeholder: '13:00', width: '25%' } },
            { name: 'pickUpBy', type: 'text', label: 'Signed out by', maxLength: 80, admin: { width: '25%' } },
          ],
        },
      ],
    },
    { name: 'note', type: 'text' },
    {
      name: 'parentNotifiedAt',
      type: 'date',
      label: 'Parent emailed at',
      admin: {
        readOnly: true,
        date: { pickerAppearance: 'dayAndTime' },
        description: 'When the family was emailed that their child was absent.',
      },
    },
    {
      name: 'markedBy',
      type: 'relationship',
      relationTo: 'users',
      admin: { readOnly: true },
    },
  ],
}
