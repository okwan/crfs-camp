import type { Payload } from 'payload'

import { siteOrigin } from '../auth/google'
import type { Locale } from '../i18n/config'
import { fill, getSignupDictionary } from '../i18n/signup'

import { formatDate, formatRange } from './dates'

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c)

const button = (href: string, label: string) =>
  `<p><a href="${href}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#fec96b;color:#292929;font-weight:700;text-decoration:none">${esc(label)}</a></p>`

type TicketEmail = {
  to: string
  locale: Locale
  code: string
  camperName: string
  campName: string
  startDate: string
  endDate: string
  fee?: number | null
  paymentEmail?: string | null
}

export async function sendTicketEmail(payload: Payload, e: TicketEmail) {
  const t = getSignupDictionary(e.locale)
  const link = `${siteOrigin()}/${e.locale}/tickets/${e.code}`
  const vars = {
    name: e.camperName,
    camp: e.campName,
    code: e.code,
    dates: formatRange(e.startDate, e.endDate, e.locale),
    fee: e.fee != null ? `$${e.fee}` : '',
    email: e.paymentEmail ?? '',
  }
  const pay = e.paymentEmail && e.fee ? fill(t.emailPay, vars) : fill(t.emailPayPending, vars)
  const intro = fill(t.emailIntro, vars)

  await payload.sendEmail({
    to: e.to,
    subject: fill(t.emailSubject, vars),
    text: `${intro}\n\n${pay}\n\n${t.emailLink}: ${link}`,
    html: `<p>${esc(intro)}</p><p>${esc(pay)}</p>${button(link, t.emailLink)}`,
  })
}

/** Tells the camp inbox that a family who had paid cancelled, so the refund isn't missed. Staff read either language. */
export async function sendRefundDueEmail(
  payload: Payload,
  e: { id: number; code: string; camperName: string; campName: string; parentName: string; parentEmail: string; fee?: number | null },
) {
  const { contact } = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
  if (!contact?.campEmail) return
  const link = `${siteOrigin()}/admin/collections/registrations/${e.id}`
  const vars = {
    name: e.camperName,
    camp: e.campName,
    code: e.code,
    parent: [e.parentName, e.parentEmail].filter(Boolean).join(', '),
    fee: e.fee != null ? `$${e.fee}` : '',
  }
  const [en, zh] = (['en', 'zh'] as const).map((l) => getSignupDictionary(l))
  const lines = [fill(en.emailRefund, vars), fill(zh.emailRefund, vars)]
  await payload.sendEmail({
    to: contact.campEmail,
    subject: fill(en.emailRefundSubject, vars),
    text: `${lines.join('\n\n')}\n\n${en.emailRefundButton}: ${link}`,
    html: `${lines.map((l) => `<p>${esc(l)}</p>`).join('')}${button(link, en.emailRefundButton)}`,
  })
}

export async function sendPaidEmail(
  payload: Payload,
  e: Pick<TicketEmail, 'to' | 'locale' | 'code' | 'camperName' | 'campName' | 'startDate'>,
) {
  const t = getSignupDictionary(e.locale)
  const link = `${siteOrigin()}/${e.locale}/tickets/${e.code}`
  const vars = { name: e.camperName, camp: e.campName, date: formatDate(e.startDate, e.locale) }
  const body = fill(t.emailPaid, vars)
  await payload.sendEmail({
    to: e.to,
    subject: fill(t.emailPaidSubject, vars),
    text: `${body}\n\n${t.emailLink}: ${link}`,
    html: `<p>${esc(body)}</p>${button(link, t.emailLink)}`,
  })
}
