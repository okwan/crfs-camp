'use server'

import { getPayload } from 'payload'

import { scheduleParentNotice, sendDueParentNotices } from '@/attendance/notifyParent'
import { runInBackground } from '@/server/background'
import { campDates, canTakeAttendance, getRoster, todayLocal } from '@/attendance/server'
import { TIME_RE, type AttendanceStatus } from '@/collections/Attendance'
import { getCurrentUser } from '@/auth/currentUser'
import { siteOrigin } from '@/auth/google'
import { isLocale, type Locale } from '@/i18n/config'
import { getAttendanceDictionary } from '@/i18n/attendance'
import { fill } from '@/i18n/signup'
import config from '@/payload.config'
import type { Attendance, Camp } from '@/payload-types'
import { formatDate } from '@/signup/dates'

const STATUSES: (AttendanceStatus | null)[] = ['present', 'late', 'absent', null]

export type MarkResult =
  { ok: true; markedAt: string | null } | { ok: false; error: 'auth' | 'forbidden' | 'invalid' }

/** Set (or clear, with null) one camper's mark for one day. Last write wins. */
export async function markAttendance(input: {
  registrationId: number
  date: string
  status: AttendanceStatus | null
}): Promise<MarkResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: 'auth' }
  if (!STATUSES.includes(input.status) || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    return { ok: false, error: 'invalid' }
  }

  const payload = await getPayload({ config: await config })
  const reg = await payload
    .findByID({
      collection: 'registrations',
      id: input.registrationId,
      depth: 1,
      overrideAccess: true,
    })
    .catch(() => null)
  if (!reg || reg.status === 'cancelled' || typeof reg.camp !== 'object')
    return { ok: false, error: 'invalid' }
  const camp = reg.camp as Camp
  if (!canTakeAttendance(user, camp)) return { ok: false, error: 'forbidden' }
  if (!campDates(camp).some((d) => d.date === input.date)) return { ok: false, error: 'invalid' }

  const findMark = async () =>
    (
      await payload.find({
        collection: 'attendance',
        where: { and: [{ registration: { equals: reg.id } }, { date: { equals: input.date } }] },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
    ).docs[0]

  if (input.status === null) {
    // A delete by query doesn't fail when another phone already cleared it.
    await payload.delete({
      collection: 'attendance',
      where: { and: [{ registration: { equals: reg.id } }, { date: { equals: input.date } }] },
      overrideAccess: true,
    })
    return { ok: true, markedAt: null }
  }

  const data = {
    status: input.status,
    markedBy: user.id,
  }
  // Two leaders (or one phone replaying its offline queue) can mark the same child at once:
  // the other one may create the mark first (unique per child and day) or clear it in between.
  // Look again and retry instead of failing.
  let saved: Attendance | undefined
  for (let attempt = 0; !saved; attempt++) {
    const current = await findMark()
    try {
      saved = current
        ? await payload.update({ collection: 'attendance', id: current.id, data, overrideAccess: true })
        : await payload.create({
            collection: 'attendance',
            overrideAccess: true,
            data: {
              ...data,
              date: input.date,
              registration: reg.id,
              camp: camp.id,
              camper: typeof reg.camper === 'object' ? reg.camper.id : reg.camper,
            },
          })
    } catch (err) {
      if (attempt >= 2) throw err
    }
  }
  // Let the family know, unless the day is already over or the camp turned it off.
  if (
    input.status === 'absent' &&
    !saved.parentNotifiedAt &&
    camp.emailParentsWhenAbsent !== false &&
    input.date >= todayLocal()
  ) {
    scheduleParentNotice(payload, saved.id)
  }
  // Send any earlier absence emails that are now due (how they go out on Vercel between scheduled runs).
  runInBackground(
    () => sendDueParentNotices(payload),
    (err) => payload.logger.error({ err }, 'Absence emails failed'),
  )
  return { ok: true, markedAt: saved.updatedAt }
}

export type SummaryState = { sent?: number; none?: boolean; error?: boolean } | null

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c)

/** Emails the camp's leaders (and the camp inbox) who is absent today, with parent phone numbers. */
export async function sendAbsenceSummary(
  _prev: SummaryState,
  formData: FormData,
): Promise<SummaryState> {
  const user = await getCurrentUser()
  const locale: Locale = isLocale(String(formData.get('locale')))
    ? (formData.get('locale') as Locale)
    : 'en'
  const campId = Number(formData.get('campId'))
  const date = String(formData.get('date') ?? '')
  if (!user || !campId) return { error: true }

  const payload = await getPayload({ config: await config })
  const camp = await payload
    .findByID({ collection: 'camps', id: campId, depth: 1, locale, overrideAccess: true })
    .catch(() => null)
  if (!camp || !canTakeAttendance(user, camp) || !campDates(camp).some((d) => d.date === date)) {
    return { error: true }
  }

  const roster = await getRoster(payload, camp, date)
  const absent = roster.filter((r) => r.status === 'absent')
  if (absent.length === 0) return { none: true }
  const unmarked = roster.filter((r) => !r.status).length

  const settings = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
  const to = new Set<string>()
  for (const l of camp.leaders ?? []) if (typeof l === 'object' && l.email) to.add(l.email)
  if (settings.contact?.campEmail) to.add(settings.contact.campEmail)
  to.add(user.email)

  const t = getAttendanceDictionary(locale)
  const day = formatDate(`${date}T19:00:00.000Z`, locale, { weekday: 'long' })
  const vars = { camp: camp.name, date: day, n: absent.length }
  const link = `${siteOrigin()}/${locale}/attendance/${camp.id}?date=${date}`
  const lines = absent.map(
    (r) =>
      `${r.name}: ${t.guardian} ${[r.guardianName, r.guardianPhone].filter(Boolean).join(' ')}`,
  )
  const intro = fill(t.emailIntro, vars)
  const tail = unmarked ? fill(t.emailUnmarked, { n: unmarked }) : ''

  try {
    await payload.sendEmail({
      to: [...to],
      subject: fill(t.emailSubject, vars),
      text: [intro, '', ...lines, '', tail, `${t.emailButton}: ${link}`].join('\n'),
      html:
        `<p>${esc(intro)}</p><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` +
        (tail ? `<p>${esc(tail)}</p>` : '') +
        `<p><a href="${link}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#fec96b;color:#292929;font-weight:700;text-decoration:none">${esc(t.emailButton)}</a></p>`,
    })
  } catch (err) {
    payload.logger.error({ err }, 'Could not send absence summary')
    return { error: true }
  }
  return { sent: to.size }
}

export type PaperRow = {
  registrationId: number
  dropOffTime: string
  dropOffBy: string
  pickUpTime: string
  pickUpBy: string
}

export type PaperResult = { ok: true; changed: number } | { ok: false; error: 'auth' | 'invalid' }

const PAPER_FIELDS = ['dropOffTime', 'dropOffBy', 'pickUpTime', 'pickUpBy'] as const

/**
 * Saves the times and names a leader copied from one day's signed paper sheet. A child with a
 * drop-off or pick-up entry on paper was there, so an empty or "absent" mark becomes "here".
 */
export async function savePaperSheet(input: {
  campId: number
  date: string
  rows: PaperRow[]
}): Promise<PaperResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: 'auth' }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(input?.date)) || !Array.isArray(input.rows)) {
    return { ok: false, error: 'invalid' }
  }
  const rows = input.rows.map((r) => ({
    registrationId: Number(r?.registrationId),
    dropOffTime: String(r?.dropOffTime ?? '').trim(),
    dropOffBy: String(r?.dropOffBy ?? '').trim(),
    pickUpTime: String(r?.pickUpTime ?? '').trim(),
    pickUpBy: String(r?.pickUpBy ?? '').trim(),
  }))
  const bad = rows.some(
    (r) =>
      !Number.isInteger(r.registrationId) ||
      [r.dropOffTime, r.pickUpTime].some((t) => t && !TIME_RE.test(t)) ||
      [r.dropOffBy, r.pickUpBy].some((n) => n.length > 80),
  )
  if (bad) return { ok: false, error: 'invalid' }

  const payload = await getPayload({ config: await config })
  const camp = await payload
    .findByID({ collection: 'camps', id: Number(input.campId), depth: 0, overrideAccess: true })
    .catch(() => null)
  if (!camp) return { ok: false, error: 'invalid' }
  if (!canTakeAttendance(user, camp)) return { ok: false, error: 'auth' }
  if (!campDates(camp).some((d) => d.date === input.date)) return { ok: false, error: 'invalid' }

  // Only children signed up for this camp; anything else in the list is ignored.
  const roster = new Map((await getRoster(payload, camp, input.date)).map((r) => [r.registrationId, r]))
  let changed = 0
  for (const row of rows) {
    const current = roster.get(row.registrationId)
    if (!current) continue
    const onPaper = PAPER_FIELDS.some((f) => row[f])
    const status =
      onPaper && (!current.status || current.status === 'absent') ? 'present' : current.status
    // Nothing on paper and no mark: nothing to save.
    if (!status) continue
    if (status === current.status && PAPER_FIELDS.every((f) => row[f] === current[f])) continue

    const data = {
      dropOffTime: row.dropOffTime,
      dropOffBy: row.dropOffBy,
      pickUpTime: row.pickUpTime,
      pickUpBy: row.pickUpBy,
      status,
      markedBy: user.id,
    }
    const existing = (
      await payload.find({
        collection: 'attendance',
        where: { and: [{ registration: { equals: row.registrationId } }, { date: { equals: input.date } }] },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
    ).docs[0]
    if (existing) {
      await payload.update({ collection: 'attendance', id: existing.id, data, overrideAccess: true })
    } else {
      await payload.create({
        collection: 'attendance',
        overrideAccess: true,
        data: {
          ...data,
          date: input.date,
          registration: row.registrationId,
          camp: camp.id,
          camper: current.camperId,
        },
      })
    }
    changed++
  }
  return { ok: true, changed }
}
