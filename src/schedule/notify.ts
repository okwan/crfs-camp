import type { Payload } from 'payload'

import { siteOrigin } from '../auth/google'
import { isLocale, type Locale } from '../i18n/config'
import { getScheduleDictionary } from '../i18n/schedule'
import { fill } from '../i18n/signup'
import type { Update } from '../payload-types'

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c)
const idOf = (v: number | { id: number } | null | undefined) => (v && typeof v === 'object' ? v.id : v)

/** Resend's free plan allows a few emails a second, so send one at a time with a short pause. */
const PAUSE_MS = 600
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export type Recipient = { email: string; locale: Locale; campIds: number[] }

/**
 * Every family with a sign-up that isn't cancelled, for the camps this update targets
 * (or every camp in its season when it targets none). One entry per guardian.
 */
export async function findRecipients(payload: Payload, update: Update): Promise<Recipient[]> {
  let campIds = (update.camps ?? []).map((c) => idOf(c)).filter((id): id is number => id != null)
  if (campIds.length === 0) {
    const camps = await payload.find({
      collection: 'camps',
      where: { season: { equals: idOf(update.season) } },
      limit: 100,
      depth: 0,
      overrideAccess: true,
    })
    campIds = camps.docs.map((c) => c.id)
  }
  if (campIds.length === 0) return []

  const regs = await payload.find({
    collection: 'registrations',
    where: { and: [{ camp: { in: campIds } }, { status: { not_equals: 'cancelled' } }] },
    pagination: false,
    depth: 1,
    overrideAccess: true,
  })

  const byGuardian = new Map<number, Recipient>()
  for (const reg of regs.docs) {
    const guardian = reg.guardian
    if (typeof guardian !== 'object' || !guardian.email) continue
    const campId = idOf(reg.camp) as number
    const existing = byGuardian.get(guardian.id)
    if (existing) {
      if (!existing.campIds.includes(campId)) existing.campIds.push(campId)
    } else {
      byGuardian.set(guardian.id, {
        email: guardian.email,
        locale: isLocale(reg.language ?? '') ? (reg.language as Locale) : 'en',
        campIds: [campId],
      })
    }
  }
  return [...byGuardian.values()]
}

/** The email for one update, in one language. `camps` names the family's camps, for the footer. */
export function updateEmail(u: Pick<Update, 'title' | 'body' | 'urgent'>, locale: Locale, camps: string) {
  const t = getScheduleDictionary(locale)
  const link = `${siteOrigin()}/${locale}/schedule`
  const paragraphs = (u.body ?? '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
  const footer = fill(t.emailFooter, { camps })
  return {
    subject: fill(u.urgent ? t.emailSubjectUrgent : t.emailSubject, { title: u.title }),
    text: `${u.title}\n\n${paragraphs.join('\n\n')}\n\n${t.emailButton}: ${link}\n\n${footer}`,
    html:
      `<h2 style="margin:0 0 12px">${esc(u.title)}</h2>` +
      paragraphs.map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('') +
      `<p><a href="${link}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#fec96b;color:#292929;font-weight:700;text-decoration:none">${esc(t.emailButton)}</a></p>` +
      `<p style="color:#666;font-size:13px">${esc(footer)}</p>`,
  }
}

/** Emails each family once, in the language they signed up in. Returns how many were sent. */
export async function notifyFamilies(payload: Payload, updateId: number): Promise<number> {
  const [en, zh] = await Promise.all(
    (['en', 'zh'] as const).map((locale) =>
      payload.findByID({ collection: 'updates', id: updateId, locale, depth: 0, overrideAccess: true }),
    ),
  )
  const versions: Record<Locale, Update> = { en, zh }
  const recipients = await findRecipients(payload, en)

  const campNames: Record<Locale, Map<number, string>> = { en: new Map(), zh: new Map() }
  for (const locale of ['en', 'zh'] as const) {
    const ids = [...new Set(recipients.flatMap((r) => r.campIds))]
    if (ids.length === 0) continue
    const camps = await payload.find({
      collection: 'camps',
      where: { id: { in: ids } },
      locale,
      depth: 0,
      limit: 100,
      overrideAccess: true,
    })
    for (const c of camps.docs) campNames[locale].set(c.id, c.name)
  }

  let sent = 0
  for (const r of recipients) {
    const camps = r.campIds.map((id) => campNames[r.locale].get(id) ?? '').filter(Boolean).join(', ')
    try {
      await payload.sendEmail({ to: r.email, ...updateEmail(versions[r.locale], r.locale, camps) })
      sent++
    } catch (err) {
      payload.logger.error({ err, to: r.email }, 'Could not send camp update email')
    }
    if (recipients.length > 1) await sleep(PAUSE_MS)
  }
  return sent
}
