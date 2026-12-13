import { getPayload, type Payload } from 'payload'
import { vi } from 'vitest'

import config from '@/payload.config'
import type { Camp, User } from '@/payload-types'

export const SEED_PASSWORD = 'camp2027!'
/** Every account these tests make starts with this, so they can be found and removed. */
export const PREFIX = 'int-test-'

import { replaceHeaders, settleBackground, testHeaders } from './state'

export { settleBackground }
export const setCookie = (cookie: string) => {
  const h = new Headers(testHeaders())
  h.set('cookie', cookie)
  replaceHeaders(h)
}

let cached: Payload | null = null
export async function testPayload() {
  cached ??= await getPayload({ config: await config })
  return cached
}

/** Makes the next server call see this person as signed in (or nobody, with null). */
export async function signInAs(email: string | null, password = SEED_PASSWORD) {
  const headers = new Headers()
  replaceHeaders(headers)
  if (!email) return null
  const payload = await testPayload()
  const { token, user } = await payload.login({ collection: 'users', data: { email, password } })
  headers.set('Authorization', `JWT ${token}`)
  return user as User
}

let n = 0
export const uniqueEmail = (what: string) => `${PREFIX}${what}-${Date.now()}-${++n}@example.test`

/** A new account with a known password. */
export async function makeUser(role: User['role'] = 'parent', extra: Partial<User> = {}) {
  const payload = await testPayload()
  const email = uniqueEmail(role)
  const user = await payload.create({
    collection: 'users',
    overrideAccess: true,
    context: { fromPublicSignIn: true },
    data: { email, password: SEED_PASSWORD, role, name: 'Test Person', phone: '604-555-0100', ...extra },
  })
  return user as User
}

/** A family (parent, child, sign-up) in a camp. */
export async function makeFamily(camp: Camp, opts: { language?: 'en' | 'zh'; status?: 'awaiting_payment' | 'paid' | 'cancelled'; dob?: string } = {}) {
  const payload = await testPayload()
  const parent = await makeUser('parent', { name: 'Robin Tester' })
  const camper = await payload.create({
    collection: 'campers',
    overrideAccess: true,
    data: {
      guardian: parent.id,
      firstName: 'Kit',
      lastName: 'Tester',
      dateOfBirth: opts.dob ?? '2019-01-01T00:00:00.000Z',
      emergencyContact: { name: 'Sam Tester', relationship: 'Aunt', phone: '604-555-0199' },
    },
  })
  const reg = await payload.create({
    collection: 'registrations',
    overrideAccess: true,
    data: {
      ticketCode: `CRFS-T${String(Date.now()).slice(-5)}${++n}`.slice(0, 11),
      status: opts.status ?? 'awaiting_payment',
      camper: camper.id,
      camp: camp.id,
      guardian: parent.id,
      language: opts.language ?? 'en',
      consent: { photos: true, video: false },
      waiver: { signedName: 'Robin Tester', signedAt: new Date().toISOString(), version: 'test' },
    },
  })
  return { parent, camper, reg }
}

/** The seeded camps (from `pnpm seed`), by English name. */
export async function seededCamp(name = 'Junior Stars') {
  const payload = await testPayload()
  const res = await payload.find({ collection: 'camps', where: { name: { equals: name } }, locale: 'en', depth: 0, limit: 1 })
  if (!res.docs[0]) throw new Error(`Run pnpm seed first: no camp "${name}"`)
  return res.docs[0]
}

/** Captures emails instead of sending them. */
export async function captureEmails() {
  const payload = await testPayload()
  const sent: { to: string; subject: string; text: string; html: string; replyTo?: string }[] = []
  const spy = vi.spyOn(payload, 'sendEmail').mockImplementation(async (msg) => {
    sent.push(msg as (typeof sent)[number])
    return {}
  })
  return { sent, restore: () => spy.mockRestore() }
}

/** Runs a server action and returns where it redirected to (or its return value). */
export async function redirectOf(run: () => Promise<unknown>): Promise<string> {
  try {
    await run()
  } catch (err) {
    const to = (err as { redirectTo?: string }).redirectTo
    if (to) return to
    throw err
  }
  throw new Error('Expected a redirect')
}

export const form = (data: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(data)) f.set(k, v)
  return f
}

/** Removes every account, child, sign-up, star and mark these tests made. */
export async function cleanUp() {
  const payload = await testPayload()
  const users = await payload.find({
    collection: 'users',
    where: { email: { like: PREFIX } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  for (const u of users.docs.filter((d) => d.email.startsWith(PREFIX))) {
    const mine = { guardian: { equals: u.id } }
    const kids = await payload.find({ collection: 'campers', where: mine, depth: 0, pagination: false, overrideAccess: true })
    if (kids.docs.length) await payload.delete({ collection: 'attendance', where: { camper: { in: kids.docs.map((k) => k.id) } }, overrideAccess: true })
    await payload.delete({ collection: 'votes', where: { voter: { equals: u.id } }, overrideAccess: true })
    await payload.delete({ collection: 'stars', where: mine, overrideAccess: true })
    await payload.delete({ collection: 'registrations', where: mine, overrideAccess: true })
    await payload.delete({ collection: 'campers', where: mine, overrideAccess: true })
    await payload.delete({ collection: 'users', id: u.id, overrideAccess: true })
  }
}
