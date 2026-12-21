import 'server-only'

import type { Payload } from 'payload'

import { hasRole } from '@/access/roles'
import type { Locale } from '@/i18n/config'
import type { Attendance, Camp, Camper, User } from '@/payload-types'
import { TZ, ageOn, campDay } from '@/signup/dates'

const idOf = (v: number | { id: number } | null | undefined) =>
  v && typeof v === 'object' ? v.id : v

/** YYYY-MM-DD for an instant, in Vancouver time. */
export const localDate = (iso: string | Date) =>
  new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ })

export const todayLocal = () => localDate(new Date())

/** Every day of a camp, as { day: 1.., date: 'YYYY-MM-DD' }. */
export function campDates(camp: Pick<Camp, 'startDate' | 'endDate'>) {
  const out: { day: number; date: string }[] = []
  const end = localDate(camp.endDate)
  for (let n = 1; n <= 60; n++) {
    const date = localDate(campDay(camp.startDate, n))
    out.push({ day: n, date })
    if (date >= end) break
  }
  return out
}

/** Organizers can take attendance for any camp; leaders only for camps they lead. */
export const canTakeAttendance = (user: User | null | undefined, camp: Camp) =>
  Boolean(
    user &&
    (hasRole(user, 'organizer') ||
      (hasRole(user, 'leader') && (camp.leaders ?? []).some((l) => idOf(l) === user.id))),
  )

/** Camps in the published season this user can take attendance for. */
export async function campsForStaff(payload: Payload, user: User, locale: Locale) {
  if (!hasRole(user, 'organizer', 'leader')) return []
  const season = await payload.find({
    collection: 'seasons',
    where: { status: { equals: 'published' } },
    sort: '-year',
    limit: 1,
    depth: 0,
  })
  const seasonId = season.docs[0]?.id
  if (!seasonId) return []
  const camps = await payload.find({
    collection: 'camps',
    where: {
      and: [
        { season: { equals: seasonId } },
        ...(hasRole(user, 'organizer') ? [] : [{ leaders: { contains: user.id } }]),
      ],
    },
    sort: 'startDate',
    depth: 0,
    limit: 50,
    locale,
    overrideAccess: true,
  })
  return camps.docs
}

export type RosterEntry = {
  registrationId: number
  camperId: number
  name: string
  age: string
  allergies: string
  medical: string
  supportNeeds: string
  photos: boolean
  video: boolean
  guardianName: string
  guardianPhone: string
  emergency: string
  status: Attendance['status'] | null
  markedAt: string | null
  /** Copied from the signed paper sheet. */
  dropOffTime: string
  dropOffBy: string
  pickUpTime: string
  pickUpBy: string
}

/** Everyone signed up (not cancelled) for a camp, with their mark for one day. */
export async function getRoster(
  payload: Payload,
  camp: Camp,
  date: string,
): Promise<RosterEntry[]> {
  const [regs, marks] = await Promise.all([
    payload.find({
      collection: 'registrations',
      where: { and: [{ camp: { equals: camp.id } }, { status: { not_equals: 'cancelled' } }] },
      depth: 1,
      pagination: false,
      overrideAccess: true,
    }),
    payload.find({
      collection: 'attendance',
      where: { and: [{ camp: { equals: camp.id } }, { date: { equals: date } }] },
      depth: 0,
      pagination: false,
      overrideAccess: true,
    }),
  ])
  const byReg = new Map(marks.docs.map((m) => [idOf(m.registration), m]))

  return regs.docs
    .filter((r) => typeof r.camper === 'object')
    .map((r) => {
      const camper = r.camper as Camper
      const guardian = typeof r.guardian === 'object' ? r.guardian : null
      const mark = byReg.get(r.id)
      const ec = camper.emergencyContact
      return {
        registrationId: r.id,
        camperId: camper.id,
        name: `${camper.firstName} ${camper.lastName}`.trim(),
        age: String(ageOn(camper.dateOfBirth, camp.startDate)),
        allergies: camper.allergies ?? '',
        medical: camper.medical ?? '',
        supportNeeds: camper.supportNeeds ?? '',
        photos: Boolean(r.consent?.photos),
        video: Boolean(r.consent?.video),
        guardianName: guardian?.name ?? '',
        guardianPhone: guardian?.phone ?? '',
        emergency: ec
          ? [ec.name, ec.relationship && `(${ec.relationship})`, ec.phone].filter(Boolean).join(' ')
          : '',
        status: mark?.status ?? null,
        markedAt: mark?.updatedAt ?? null,
        dropOffTime: mark?.dropOffTime ?? '',
        dropOffBy: mark?.dropOffBy ?? '',
        pickUpTime: mark?.pickUpTime ?? '',
        pickUpBy: mark?.pickUpBy ?? '',
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** Every camper's mark for every day of a camp, ready for a spreadsheet. */
export async function attendanceSheet(payload: Payload, camp: Camp) {
  const dates = campDates(camp)
  const [regs, marks] = await Promise.all([
    payload.find({
      collection: 'registrations',
      where: { and: [{ camp: { equals: camp.id } }, { status: { not_equals: 'cancelled' } }] },
      depth: 1,
      pagination: false,
      overrideAccess: true,
    }),
    payload.find({
      collection: 'attendance',
      where: { camp: { equals: camp.id } },
      depth: 0,
      pagination: false,
      overrideAccess: true,
    }),
  ])
  const mark = new Map(marks.docs.map((m) => [`${idOf(m.registration)}|${m.date}`, m]))
  const label = { present: 'Present', late: 'Late', absent: 'Absent' } as const

  const header = [
    'Camper',
    'Age',
    'Parent or guardian',
    'Phone',
    ...dates.map((d) => `Day ${d.day} (${d.date})`),
    'Present',
    'Late',
    'Absent',
    'Not marked',
    'Notes',
  ]
  const rows = regs.docs
    .filter((r) => typeof r.camper === 'object')
    .map((r) => {
      const camper = r.camper as Camper
      const guardian = typeof r.guardian === 'object' ? r.guardian : null
      const days = dates.map((d) => mark.get(`${r.id}|${d.date}`))
      const count = (s: string) => days.filter((m) => m?.status === s).length
      const notes = days
        .map((m, i) => (m?.note ? `Day ${dates[i].day}: ${m.note}` : ''))
        .filter(Boolean)
        .join('; ')
      return [
        `${camper.firstName} ${camper.lastName}`.trim(),
        ageOn(camper.dateOfBirth, camp.startDate),
        guardian?.name ?? '',
        guardian?.phone ?? '',
        ...days.map((m) => (m ? label[m.status] : '')),
        count('present'),
        count('late'),
        count('absent'),
        days.filter((m) => !m).length,
        notes,
      ]
    })
    .sort((a, b) => String(a[0]).localeCompare(String(b[0])))
  return [header, ...rows]
}

/**
 * One row per camper per camp day with the times and names copied from the signed paper sheet,
 * ready to import into Google Sheets or Excel. The paper stays the signed record.
 */
export async function signInLog(payload: Payload, camp: Camp) {
  const dates = campDates(camp)
  const [regs, marks] = await Promise.all([
    payload.find({
      collection: 'registrations',
      where: { and: [{ camp: { equals: camp.id } }, { status: { not_equals: 'cancelled' } }] },
      depth: 1,
      pagination: false,
      overrideAccess: true,
    }),
    payload.find({
      collection: 'attendance',
      where: { camp: { equals: camp.id } },
      depth: 0,
      pagination: false,
      overrideAccess: true,
    }),
  ])
  const mark = new Map(marks.docs.map((m) => [`${idOf(m.registration)}|${m.date}`, m]))
  const label = { present: 'Present', late: 'Late', absent: 'Absent' } as const
  const campers = regs.docs
    .filter((r) => typeof r.camper === 'object')
    .map((r) => {
      const camper = r.camper as Camper
      return { id: r.id, name: `${camper.firstName} ${camper.lastName}`.trim() }
    })
    .sort((a, b) => a.name.localeCompare(b.name))

  const header = [
    'Date',
    'Day',
    'Camper',
    'Roll call',
    'Drop-off time',
    'Signed in by',
    'Pick-up time',
    'Signed out by',
    'Note',
  ]
  const rows = dates.flatMap((d) =>
    campers.map((c) => {
      const m = mark.get(`${c.id}|${d.date}`)
      return [
        d.date,
        d.day,
        c.name,
        m ? label[m.status] : '',
        m?.dropOffTime ?? '',
        m?.dropOffBy ?? '',
        m?.pickUpTime ?? '',
        m?.pickUpBy ?? '',
        m?.note ?? '',
      ]
    }),
  )
  return [header, ...rows]
}

/** The camp day a page should open on: the one asked for, else today, else the first day. */
export function pickDate(dates: { date: string }[], asked: string | undefined, today = todayLocal()) {
  return (
    dates.find((d) => d.date === asked)?.date ??
    dates.find((d) => d.date === today)?.date ??
    dates[0].date
  )
}
