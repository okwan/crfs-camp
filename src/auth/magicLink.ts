import 'server-only'

import crypto from 'node:crypto'
import type { Payload } from 'payload'

import type { Locale } from '@/i18n/config'
import type { User } from '@/payload-types'

import { findOrCreateParent, normalizeEmail } from './users'

const TOKEN_TTL_MS = 15 * 60 * 1000
const RESEND_COOLDOWN_MS = 60 * 1000

const hash = (token: string) => crypto.createHash('sha256').update(token).digest('hex')

const copy = {
  en: {
    subject: 'Your sign-in link for CRFS Summer Camps',
    body: (link: string) =>
      `Tap the link below to sign in to CRFS Summer Camps. It works once and expires in 15 minutes.\n\n${link}\n\nIf you didn't ask for this, you can ignore this email.`,
    button: 'Sign in',
    html: (link: string) =>
      `<p>Tap the button below to sign in to CRFS Summer Camps. It works once and expires in 15 minutes.</p><p><a href="${link}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#fec96b;color:#292929;font-weight:700;text-decoration:none">Sign in</a></p><p style="color:#5c5c5c">If you didn't ask for this, you can ignore this email.</p>`,
  },
  zh: {
    subject: 'CRFS 夏令营登录链接',
    body: (link: string) =>
      `点击下面的链接登录 CRFS 夏令营。链接只能使用一次，15 分钟后失效。\n\n${link}\n\n如果这不是您本人的操作，请忽略此邮件。`,
    button: '登录',
    html: (link: string) =>
      `<p>点击下面的按钮登录 CRFS 夏令营。链接只能使用一次，15 分钟后失效。</p><p><a href="${link}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#fec96b;color:#292929;font-weight:700;text-decoration:none">登录</a></p><p style="color:#5c5c5c">如果这不是您本人的操作，请忽略此邮件。</p>`,
  },
}

/**
 * Creates a parent account if needed and emails a one-time sign-in link.
 * Returns the link itself only in development, so it can be shown on screen for testing.
 */
export async function sendMagicLink(
  payload: Payload,
  args: { email: string; locale: Locale; origin: string },
): Promise<{ devLink?: string; throttled?: boolean }> {
  const user = await findOrCreateParent(payload, { email: args.email, locale: args.locale })

  // loginTokenSentAt is a hidden field, so it has to be read with showHiddenFields
  // (the user above never includes it, which used to let every request send a new link).
  const withHidden = await payload.findByID({
    collection: 'users',
    id: user.id,
    depth: 0,
    overrideAccess: true,
    showHiddenFields: true,
  })
  const sentAt = withHidden.loginTokenSentAt ? new Date(withHidden.loginTokenSentAt).getTime() : 0
  if (Date.now() - sentAt < RESEND_COOLDOWN_MS) return { throttled: true }

  const token = crypto.randomBytes(32).toString('base64url')
  await payload.update({
    collection: 'users',
    id: user.id,
    overrideAccess: true,
    data: {
      loginTokenHash: hash(token),
      loginTokenExpires: new Date(Date.now() + TOKEN_TTL_MS).toISOString(),
      loginTokenSentAt: new Date().toISOString(),
    },
  })

  const params = new URLSearchParams({ email: user.email, token })
  const link = `${args.origin}/${args.locale}/sign-in/check?${params}`
  const t = copy[args.locale]

  await payload.sendEmail({
    to: user.email,
    subject: t.subject,
    text: t.body(link),
    html: t.html(link),
  })

  return process.env.NODE_ENV === 'development' ? { devLink: link } : {}
}

/** Checks a sign-in link. On success the token is used up and the user is returned. */
export async function redeemMagicLink(
  payload: Payload,
  args: { email: string; token: string },
): Promise<User | null> {
  const found = await payload.find({
    collection: 'users',
    where: { email: { equals: normalizeEmail(args.email) } },
    limit: 1,
    overrideAccess: true,
    showHiddenFields: true,
  })
  const user = found.docs[0]
  if (!user?.loginTokenHash || !user.loginTokenExpires) return null

  const expected = Buffer.from(user.loginTokenHash, 'hex')
  const actual = Buffer.from(hash(args.token), 'hex')
  const matches = expected.length === actual.length && crypto.timingSafeEqual(expected, actual)
  const fresh = new Date(user.loginTokenExpires).getTime() > Date.now()

  // Use up the token whatever the outcome, so a link can't be guessed at repeatedly.
  // Written straight to the database: hidden fields set to null are dropped by a normal update.
  await payload.db.updateOne({
    collection: 'users',
    where: { id: { equals: user.id } },
    data: { loginTokenHash: null, loginTokenExpires: null },
  })

  if (!matches || !fresh) return null

  // Return the user without the hidden token fields, so saving the new session
  // can't write the old token back.
  return payload.findByID({ collection: 'users', id: user.id, overrideAccess: true })
}
