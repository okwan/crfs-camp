import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'

import { siteOrigin } from '../auth/google'
import { isLocale, type Locale } from '../i18n/config'
import { getAttendanceDictionary } from '../i18n/attendance'
import { fill } from '../i18n/signup'
import { formatDate } from '../signup/dates'

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c)

/**
 * How long to wait after an "absent" tap before emailing the family, so a leader can fix a
 * wrong tap first. Ten minutes on the real site; a few seconds in development and tests.
 */
export const absenceEmailDelay = () => {
  const fromEnv = Number(process.env.ABSENCE_EMAIL_DELAY_MS)
  if (Number.isFinite(fromEnv) && fromEnv >= 0 && process.env.ABSENCE_EMAIL_DELAY_MS) return fromEnv
  return process.env.NODE_ENV === 'production' ? 10 * 60_000 : 3_000
}

/** True on a host where the server only runs during requests (Vercel), so timers don't survive. */
const serverless = () => Boolean(process.env.VERCEL)

/**
 * Waits, then emails the family if the mark is still "absent" and they haven't been told yet.
 * On a long-running server this is a timer. On Vercel, sendDueParentNotices() picks it up
 * instead: it runs after every roll-call tap and from a scheduled call to /jobs/absence-emails.
 */
export function scheduleParentNotice(payload: Payload, attendanceId: number) {
  if (serverless()) return
  setTimeout(() => {
    notifyParent(payload, attendanceId).catch((err) =>
      payload.logger.error({ err, attendanceId }, 'Absence email to parent failed'),
    )
  }, absenceEmailDelay())
}

const vancouverToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Vancouver' })

/**
 * Emails every family whose child was marked absent today at least the delay ago and hasn't
 * been told yet. Returns how many emails went out. Safe to run often and in parallel.
 */
export async function sendDueParentNotices(payload: Payload): Promise<number> {
  const cutoff = new Date(Date.now() - absenceEmailDelay()).toISOString()
  const due = await payload.find({
    collection: 'attendance',
    where: {
      and: [
        { status: { equals: 'absent' } },
        { parentNotifiedAt: { exists: false } },
        { date: { greater_than_equal: vancouverToday() } },
        { updatedAt: { less_than_equal: cutoff } },
      ],
    },
    limit: 200,
    depth: 0,
    overrideAccess: true,
  })
  let sent = 0
  for (const mark of due.docs) {
    try {
      if (await notifyParent(payload, mark.id)) sent++
    } catch (err) {
      payload.logger.error({ err, attendanceId: mark.id }, 'Absence email to parent failed')
    }
  }
  return sent
}

/** Marks the family as told, unless someone already did. True when this call made the claim. */
async function claimNotice(payload: Payload, attendanceId: number): Promise<boolean> {
  const db = payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<{ rows: unknown[] }> } }
  const res = await db.drizzle.execute(
    sql`UPDATE attendance SET parent_notified_at = now()
        WHERE id = ${attendanceId} AND status = 'absent' AND parent_notified_at IS NULL
        RETURNING id`,
  )
  return res.rows.length === 1
}

/** Returns true when an email went out. Safe to call more than once: it sends at most one. */
export async function notifyParent(payload: Payload, attendanceId: number): Promise<boolean> {
  const mark = await payload
    .findByID({ collection: 'attendance', id: attendanceId, depth: 0, overrideAccess: true })
    .catch(() => null)
  if (!mark || mark.status !== 'absent' || mark.parentNotifiedAt) return false

  const reg = await payload
    .findByID({
      collection: 'registrations',
      id: typeof mark.registration === 'object' ? mark.registration.id : mark.registration,
      depth: 1,
      overrideAccess: true,
    })
    .catch(() => null)
  if (!reg || reg.status === 'cancelled') return false
  const guardian = typeof reg.guardian === 'object' ? reg.guardian : null
  const camper = typeof reg.camper === 'object' ? reg.camper : null
  if (!guardian?.email || !camper) return false

  const locale: Locale = isLocale(reg.language ?? '') ? (reg.language as Locale) : 'en'
  const campId = typeof reg.camp === 'object' ? reg.camp.id : reg.camp
  const camp = await payload.findByID({ collection: 'camps', id: campId, locale, depth: 0, overrideAccess: true })
  if (camp.emailParentsWhenAbsent === false) return false

  // Claim it before sending, in one database step, so two runs at once (a timer and the job,
  // or the job started by two roll-call taps) can't both email. Only the run that flips
  // parent_notified_at from empty gets a row back.
  if (!(await claimNotice(payload, mark.id))) return false

  const settings = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
  const t = getAttendanceDictionary(locale)
  const vars = {
    child: camper.firstName,
    parent: (guardian.name ?? '').split(' ')[0] || guardian.email,
    camp: camp.name,
    date: formatDate(`${mark.date}T19:00:00.000Z`, locale, { weekday: 'long' }),
    phone: settings.contact?.phone ?? '',
  }
  const paragraphs = [
    fill(t.parentIntro, vars),
    t.parentKnown,
    fill(t.parentCall, vars),
  ]
  const footer = t.parentFooter
  const link = `${siteOrigin()}/${locale}/account`

  try {
    await payload.sendEmail({
      to: guardian.email,
      ...(settings.contact?.campEmail ? { replyTo: settings.contact.campEmail } : {}),
      subject: fill(t.parentSubject, vars),
      text: `${paragraphs.join('\n\n')}\n\n${link}\n\n${footer}`,
      html:
        paragraphs.map((p) => `<p>${esc(p)}</p>`).join('') +
        `<p style="color:#666;font-size:13px">${esc(footer)}</p>`,
    })
  } catch (err) {
    // Let a later "absent" tap try again.
    await payload.update({
      collection: 'attendance',
      id: mark.id,
      data: { parentNotifiedAt: null },
      overrideAccess: true,
    })
    throw err
  }
  return true
}
