import type { PayloadHandler, PayloadRequest } from 'payload'

import { hasRole } from '../access/roles'
import { isLocale } from '../i18n/config'
import type { Update } from '../payload-types'
import { findRecipients, updateEmail } from '../schedule/notify'

type Draft = Partial<Pick<Update, 'title' | 'body' | 'urgent' | 'season' | 'camps'>> & { locale?: string }

const readDraft = async (req: PayloadRequest): Promise<Draft> => {
  try {
    return ((await req.json?.()) ?? {}) as Draft
  } catch {
    return {}
  }
}

const ids = (v: unknown) =>
  (Array.isArray(v) ? v : []).map((c) => Number(c && typeof c === 'object' ? (c as { id: number }).id : c)).filter((n) => n > 0)

/** Who an update in progress would reach, before it's saved. */
async function audience(req: PayloadRequest, draft: Draft) {
  const season = Number(draft.season && typeof draft.season === 'object' ? draft.season.id : draft.season)
  if (!season) return { families: 0, chinese: 0 }
  const recipients = await findRecipients(req.payload, { season, camps: ids(draft.camps) } as Update)
  return { families: recipients.length, chinese: recipients.filter((r) => r.locale === 'zh').length }
}

const organizerOnly = (req: PayloadRequest) =>
  hasRole(req.user, 'organizer') ? null : Response.json({ error: 'Not allowed.' }, { status: 403 })

/** POST /api/updates/audience: how many families the update would email, and how many read Chinese. */
export const updateAudience: PayloadHandler = async (req) =>
  organizerOnly(req) ?? Response.json(await audience(req, await readDraft(req)))

/** POST /api/updates/test-email: sends the update as it stands to the organizer, so they can check it first. */
export const updateTestEmail: PayloadHandler = async (req) => {
  const denied = organizerOnly(req)
  if (denied) return denied
  const draft = await readDraft(req)
  if (!draft.title?.trim() || !draft.body?.trim()) {
    return Response.json({ error: 'Write a title and a message first.' }, { status: 400 })
  }
  const locale = isLocale(draft.locale ?? '') ? (draft.locale as 'en' | 'zh') : 'en'
  const email = updateEmail({ title: draft.title, body: draft.body, urgent: Boolean(draft.urgent) }, locale, locale === 'zh' ? '（示例营队）' : '(sample camp)')
  const to = req.user!.email as string
  await req.payload.sendEmail({ to, ...email, subject: `[TEST] ${email.subject}` })
  return Response.json({ to })
}
