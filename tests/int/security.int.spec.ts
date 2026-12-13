import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { requestSignInLink } from '@/app/(frontend)/[locale]/sign-in/actions'
import { allowEmailRequest, EMAIL_LIMIT, EMAIL_WINDOW_MS } from '@/auth/rateLimit'
import { secureCookies } from '@/collections/Users'
import type { User } from '@/payload-types'

import { captureEmails, cleanUp, form, makeFamily, makeUser, redirectOf, seededCamp, testPayload, uniqueEmail } from './helpers'
import { replaceHeaders } from './state'

const asUser = (user: User) => ({ user: { ...user, collection: 'users' as const } })

describe('account and data protection', () => {
  let emails: Awaited<ReturnType<typeof captureEmails>>
  beforeAll(async () => {
    emails = await captureEmails()
  })
  afterAll(async () => {
    emails.restore()
    replaceHeaders(new Headers())
    await cleanUp()
  })

  it('a parent cannot change their own email address, but can change their name', async () => {
    const payload = await testPayload()
    const parent = await makeUser('parent')
    await expect(
      payload.update({ collection: 'users', id: parent.id, data: { email: uniqueEmail('taken-over') }, overrideAccess: false, req: asUser(parent) }),
    ).rejects.toThrow()
    const renamed = await payload.update({
      collection: 'users',
      id: parent.id,
      data: { name: 'New Name', email: parent.email.toUpperCase() },
      overrideAccess: false,
      req: asUser(parent),
    })
    expect(renamed.name).toBe('New Name')
    expect(renamed.email).toBe(parent.email)
  })

  it('an organizer can change someone’s email address', async () => {
    const payload = await testPayload()
    const organizer = await makeUser('organizer')
    const parent = await makeUser('parent')
    const email = uniqueEmail('moved')
    const saved = await payload.update({ collection: 'users', id: parent.id, data: { email }, overrideAccess: false, req: asUser(organizer) })
    expect(saved.email).toBe(email)
  })

  it('only organizers can unlock an account locked by wrong passwords', async () => {
    const payload = await testPayload()
    const parent = await makeUser('parent')
    const organizer = await makeUser('organizer')
    const target = await makeUser('leader')
    await expect(
      payload.unlock({ collection: 'users', data: { email: target.email } as never, overrideAccess: false, req: asUser(parent) }),
    ).rejects.toThrow()
    await expect(
      payload.unlock({ collection: 'users', data: { email: target.email } as never, overrideAccess: false, req: asUser(organizer) }),
    ).resolves.toBe(true)
  })

  it('families don’t see staff notes on their sign-up; staff do', async () => {
    const payload = await testPayload()
    const camp = await seededCamp()
    const { parent, reg } = (await makeFamily(camp)) as unknown as { parent: User; reg: { id: number } }
    await payload.update({ collection: 'registrations', id: reg.id, data: { organizerNotes: 'Private note' }, overrideAccess: true })
    const asFamily = await payload.findByID({ collection: 'registrations', id: reg.id, overrideAccess: false, req: asUser(parent) })
    expect(asFamily.organizerNotes).toBeUndefined()
    const organizer = await makeUser('organizer')
    const asStaff = await payload.findByID({ collection: 'registrations', id: reg.id, overrideAccess: false, req: asUser(organizer) })
    expect(asStaff.organizerNotes).toBe('Private note')
  })

  it('a parent cannot move their child to another account', async () => {
    const payload = await testPayload()
    const camp = await seededCamp()
    const { parent, camper } = (await makeFamily(camp)) as unknown as { parent: User; camper: { id: number } }
    const other = await makeUser('parent')
    const saved = await payload.update({
      collection: 'campers',
      id: camper.id,
      data: { guardian: other.id, allergies: 'None' },
      overrideAccess: false,
      req: asUser(parent),
    })
    expect(typeof saved.guardian === 'object' ? saved.guardian.id : saved.guardian).toBe(parent.id)
    expect(saved.allergies).toBe('None')
  })

  it('limits sign-in and password emails from one internet address', async () => {
    const payload = await testPayload()
    const ip = `203.0.113.${Math.floor(Math.random() * 200) + 1}`
    const h = new Headers({ 'x-forwarded-for': `${ip}, 10.0.0.1` })
    const start = Date.now()
    for (let i = 0; i < EMAIL_LIMIT; i++) expect(await allowEmailRequest(payload, h, start)).toBe(true)
    expect(await allowEmailRequest(payload, h, start + 1000)).toBe(false)
    // Another address is unaffected; the window resets later.
    expect(await allowEmailRequest(payload, new Headers({ 'x-real-ip': `198.51.100.${Math.floor(Math.random() * 200) + 1}` }), start)).toBe(true)
    expect(await allowEmailRequest(payload, h, start + EMAIL_WINDOW_MS + 1)).toBe(true)
    // No address known (a local run): never limited.
    expect(await allowEmailRequest(payload, new Headers())).toBe(true)
    for (let i = 0; i <= EMAIL_LIMIT; i++) expect(await allowEmailRequest(payload, new Headers({ 'x-forwarded-for': '::1' }))).toBe(true)
  })

  it('the sign-in form says "wait" instead of emailing once an address hits the limit', async () => {
    const payload = await testPayload()
    const h = new Headers({ 'x-real-ip': `192.0.2.${Math.floor(Math.random() * 200) + 1}` })
    for (let i = 0; i < EMAIL_LIMIT; i++) await allowEmailRequest(payload, h)
    replaceHeaders(h)
    const before = emails.sent.length
    const to = await redirectOf(() => requestSignInLink(form({ locale: 'en', email: uniqueEmail('limited') })))
    expect(to).toContain('throttled=1')
    expect(emails.sent.length).toBe(before)
    await expect(
      payload.forgotPassword({ collection: 'users', data: { email: 'parent@crfs.test' }, disableEmail: true, req: { headers: h } }),
    ).rejects.toThrow(/Too many requests/)
    replaceHeaders(new Headers())
  })

  it('marks the sign-in cookie Secure on a hosted (https) site only', () => {
    expect(secureCookies('https://camp.example', undefined)).toBe(true)
    expect(secureCookies('http://localhost:3000', '1')).toBe(true)
    expect(secureCookies('http://localhost:3000', undefined)).toBe(false)
  })
})
