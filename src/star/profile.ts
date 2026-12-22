import 'server-only'

import type { Payload } from 'payload'

import { campDates, localDate, todayLocal } from '@/attendance/server'
import type { Locale } from '@/i18n/config'
import type { Camp, Camper, User } from '@/payload-types'
import { fill } from '@/i18n/signup'
import { TZ, formatDate } from '@/signup/dates'

import { DEFAULT_CHOICES, validChoices, type StarChoices } from './options'
import {
  LOCKABLE_GROUPS,
  lockedOn,
  lockedPicks,
  unlockedOnDay,
  type CatalogueEntry,
  type LockableKey,
  type UnlockDay,
} from './unlocks'

const idOf = (v: number | { id: number } | null | undefined) => (v && typeof v === 'object' ? v.id : (v ?? null))

/** Every day of unlocks the organizers set, as camp-local dates. */
export async function getUnlockDays(payload: Payload): Promise<UnlockDay[]> {
  const res = await payload.find({
    collection: 'daily-unlocks',
    depth: 0,
    limit: 500,
    pagination: false,
    overrideAccess: true,
    select: { unlocksOn: true, items: true },
  })
  return res.docs.map((d) => ({ date: localDate(d.unlocksOn), items: (d.items ?? []) as string[] }))
}

/** This family's child, or null (another family's child, or no such child). */
export async function familyCamper(payload: Payload, user: User | null, id: unknown): Promise<Camper | null> {
  const n = Number(id)
  if (!user || !Number.isInteger(n) || n <= 0) return null
  const camper = await payload.findByID({ collection: 'campers', id: n, depth: 0, overrideAccess: true }).catch(() => null)
  return camper && idOf(camper.guardian) === user.id ? camper : null
}

/** The name a child's star carries: their first name, cleaned like a creator name. */
const starName = (camper: Pick<Camper, 'firstName'>) => (camper.firstName ?? '').trim().split(/\s+/)[0] || 'Star'

/** The child's saved look, or the basic one if they haven't made it yet. */
export function profileLook(camper: Pick<Camper, 'avatar' | 'firstName'>): StarChoices {
  const saved = camper.avatar ? validChoices({ ...(camper.avatar as object), creatorName: starName(camper) }) : null
  return saved ?? { ...DEFAULT_CHOICES, creatorName: starName(camper) }
}

/**
 * Items this child can't use yet, each with the words to show on it ("Unlocks July 8").
 * What the child already wears stays theirs, so it's never listed.
 */
export function lockedLabels(
  camper: Pick<Camper, 'avatar' | 'firstName'>,
  days: UnlockDay[],
  today: string,
  locale: Locale,
  /** Words with a {date} in them. */
  text: string,
): Record<string, string> {
  const locked = lockedOn(days, today)
  const worn = camper.avatar ? lockedPicks(profileLook(camper), locked) : []
  // Unlock days are plain dates; noon in Vancouver reads as the same day in every format.
  return Object.fromEntries(
    Object.entries(locked)
      .filter(([item]) => !worn.includes(item))
      .map(([item, date]) => [
        item,
        fill(text, { date: formatDate(`${date}T19:00:00.000Z`, locale, { month: 'short' }) }),
      ]),
  )
}

export type SaveResult = { ok: true } | { ok: false; error: 'auth' | 'invalid' | 'locked' }

/** Saves a child's own star. Only the child's family can, and only with items already unlocked. */
export async function saveProfileLook(
  payload: Payload,
  user: User | null,
  camperId: unknown,
  input: Partial<StarChoices>,
  today = todayLocal(),
): Promise<SaveResult> {
  if (!user) return { ok: false, error: 'auth' }
  const camper = await familyCamper(payload, user, camperId)
  if (!camper) return { ok: false, error: 'auth' }
  // The profile carries no story, so no free text is kept.
  const choices = validChoices({ ...input, creatorName: starName(camper), detail: '' })
  if (!choices) return { ok: false, error: 'invalid' }
  // An item the child already wears stays theirs, even if organizers later move its day.
  const worn = new Set(camper.avatar ? Object.keys(LOCKABLE_GROUPS).map((k) => `${k}:${profileLook(camper)[k as LockableKey]}`) : [])
  const locked = lockedOn(await getUnlockDays(payload), today)
  if (lockedPicks(choices, locked).some((item) => !worn.has(item))) return { ok: false, error: 'locked' }
  await payload.update({
    collection: 'campers',
    id: camper.id,
    data: { avatar: choices, avatarSavedAt: new Date().toISOString() },
    overrideAccess: true,
  })
  return { ok: true }
}

/** Start and end (exclusive) of a camp-local day, as instants. */
export function dayBounds(date: string): [Date, Date] {
  const noon = new Date(`${date}T12:00:00Z`)
  const name = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' })
    .formatToParts(noon)
    .find((p) => p.type === 'timeZoneName')?.value
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(name ?? '')
  const offset = m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0
  const start = new Date(Date.parse(`${date}T00:00:00Z`) - offset * 60_000)
  return [start, new Date(start.getTime() + 24 * 60 * 60 * 1000)]
}

export type DailyReport = {
  date: string
  when: 'past' | 'today' | 'future'
  /** Every camp day this child is signed up for, to move between reports. */
  days: string[]
  camp: { name: string; day: number; theme: string | null } | null
  attendance: 'present' | 'late' | 'absent' | null
  activities: { start: string; end: string | null; activity: string; place: string | null }[]
  photos: number
  unlocks: CatalogueEntry[]
  messages: string[]
}

/** Which day's report to show: the one asked for if it's a camp day, else today, the last day so far, or the first. */
export function pickDay(days: string[], asked: string | undefined, today: string): string {
  if (asked && days.includes(asked)) return asked
  if (days.length === 0 || days.includes(today)) return today
  const past = days.filter((d) => d <= today)
  return past.length ? past[past.length - 1] : days[0]
}

/** A short report of a child's camp day for their family: where they were, what was on, what unlocked. */
export async function dailyReport(
  payload: Payload,
  user: User,
  camper: Camper,
  opts: { day?: string; locale: Locale; today?: string; unlockDays?: UnlockDay[] },
): Promise<DailyReport> {
  const today = opts.today ?? todayLocal()
  const regs = await payload.find({
    collection: 'registrations',
    where: { and: [{ camper: { equals: camper.id } }, { status: { not_equals: 'cancelled' } }] },
    depth: 1,
    locale: opts.locale,
    limit: 20,
    overrideAccess: true,
  })
  const byDay = new Map<string, { reg: number; camp: Camp; day: number }>()
  for (const r of regs.docs) {
    const camp = typeof r.camp === 'object' ? r.camp : null
    if (!camp) continue
    for (const d of campDates(camp)) if (!byDay.has(d.date)) byDay.set(d.date, { reg: r.id, camp, day: d.day })
  }
  const days = [...byDay.keys()].sort()
  const date = pickDay(days, opts.day, today)
  const when = date < today ? 'past' : date === today ? 'today' : 'future'
  const here = byDay.get(date)

  const unlockDays = opts.unlockDays ?? (await getUnlockDays(payload))
  const notes = await payload.find({
    collection: 'daily-unlocks',
    where: { unlocksOn: { greater_than_equal: dayBounds(date)[0].toISOString(), less_than: dayBounds(date)[1].toISOString() } },
    locale: opts.locale,
    depth: 0,
    overrideAccess: true,
    select: { message: true },
  })
  const report: DailyReport = {
    date,
    when,
    days,
    camp: null,
    attendance: null,
    activities: [],
    photos: 0,
    // Prizes only show once their day has come.
    unlocks: when === 'future' ? [] : unlockedOnDay(unlockDays, date),
    messages: when === 'future' ? [] : notes.docs.map((n) => n.message?.trim()).filter((m): m is string => Boolean(m)),
  }
  if (!here) return report

  const plan = (here.camp.schedule ?? []).find((s) => s.day === here.day)
  report.camp = { name: here.camp.name, day: here.day, theme: plan?.theme ?? null }
  report.activities = (plan?.items ?? []).map((i) => ({
    start: i.start,
    end: i.end ?? null,
    activity: i.activity,
    place: i.place ?? null,
  }))
  if (when === 'future') return report

  const [mark, photos] = await Promise.all([
    payload.find({
      collection: 'attendance',
      where: { and: [{ registration: { equals: here.reg } }, { date: { equals: date } }] },
      depth: 0,
      limit: 1,
      overrideAccess: true,
    }),
    // Counted as this family sees them: hidden photos and closed albums don't count.
    payload.count({
      collection: 'photos',
      where: {
        and: [
          { camp: { equals: here.camp.id } },
          { createdAt: { greater_than_equal: dayBounds(date)[0].toISOString() } },
          { createdAt: { less_than: dayBounds(date)[1].toISOString() } },
        ],
      },
      user,
      overrideAccess: false,
    }),
  ])
  report.attendance = (mark.docs[0]?.status as DailyReport['attendance']) ?? null
  report.photos = photos.totalDocs
  return report
}
