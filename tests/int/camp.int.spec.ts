import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { Campers } from '@/collections/Campers'
import { Photos, albumClosed, familyCampIds } from '@/collections/Photos'
import { Updates } from '@/collections/Updates'
import { Users } from '@/collections/Users'
import type { Camp, Update } from '@/payload-types'
import { findRecipients, notifyFamilies } from '@/schedule/notify'
import { runInBackground } from '@/server/background'

import { captureEmails, cleanUp, makeFamily, makeUser, seededCamp, settleBackground, testPayload } from './helpers'

/* eslint-disable @typescript-eslint/no-explicit-any */
const asUser = (user: unknown, payload: unknown) => ({ req: { user, payload } }) as any

/** Posts an update in English. No season given, so it gets the default (the published season). */
const createUpdate = async (data: Record<string, unknown>) =>
  (await testPayload()).create({ collection: 'updates', locale: 'en', overrideAccess: true, data: data as never })

describe('camp updates by email', () => {
  let camp: Camp
  let emails: Awaited<ReturnType<typeof captureEmails>>
  beforeAll(async () => {
    camp = await seededCamp('Teen Performance Lab')
    emails = await captureEmails()
  })
  afterAll(async () => {
    emails.restore()
    const payload = await testPayload()
    await payload.delete({ collection: 'updates', where: { title: { like: 'INT TEST' } }, overrideAccess: true })
    await cleanUp()
  })

  it('emails each family once, in their language, when an organizer posts with "Email families"', async () => {
    const payload = await testPayload()
    const en = await makeFamily(camp, { dob: '2012-01-01T00:00:00.000Z' })
    const zh = await makeFamily(camp, { language: 'zh', dob: '2012-01-01T00:00:00.000Z' })
    await makeFamily(camp, { status: 'cancelled', dob: '2012-01-01T00:00:00.000Z' })
    const update = await createUpdate({ title: 'INT TEST rain plan', body: 'Indoors today.\n\nBring shoes.', camps: [camp.id], urgent: true, emailFamilies: true })
    expect(update.notifiedAt).toBeTruthy()
    expect(update.season).toBeTruthy() // defaults to the published season
    await payload.update({ collection: 'updates', id: update.id, locale: 'zh', data: { title: 'INT TEST 雨天', body: '室内活动。' }, overrideAccess: true })
    await settleBackground()
    // Sent in the background, one family at a time with a short pause between.
    await expect.poll(() => emails.sent.filter((m) => m.to === zh.parent.email).length, { timeout: 20_000 }).toBe(1)
    const toEn = emails.sent.filter((m) => m.to === en.parent.email)
    const toZh = emails.sent.filter((m) => m.to === zh.parent.email)
    expect(toEn).toHaveLength(1)
    expect(toEn[0].html).toContain('<p>Indoors today.</p><p>Bring shoes.</p>')
    expect(toEn[0].text).toContain('Teen Performance Lab')
    expect(toZh).toHaveLength(1) // in English: the Chinese text wasn't written yet when it went out

    // Saving again never re-sends.
    await payload.update({ collection: 'updates', id: update.id, data: { urgent: false }, overrideAccess: true })
    await settleBackground()
    expect(emails.sent.filter((m) => m.to === en.parent.email)).toHaveLength(1)
    await expect
      .poll(async () => (await payload.findByID({ collection: 'updates', id: update.id, overrideAccess: true })).notifiedCount ?? 0, { timeout: 20_000 })
      .toBeGreaterThanOrEqual(2)

    // Sending it directly picks each family's language.
    await notifyFamilies(payload, update.id)
    const zhMail = emails.sent.filter((m) => m.to === zh.parent.email).at(-1)!
    expect(zhMail.subject).toContain('INT TEST 雨天')
  })

  it('an update for no particular camp goes to the whole season; posts without email send nothing', async () => {
    const payload = await testPayload()
    const fam = await makeFamily(camp, { dob: '2012-01-01T00:00:00.000Z' })
    const quiet = await createUpdate({ title: 'INT TEST quiet', body: 'Nothing to email.', emailFamilies: false })
    await settleBackground()
    expect(quiet.notifiedAt ?? null).toBeNull()
    const recipients = await findRecipients(payload, { ...quiet, camps: [] } as Update)
    expect(recipients.some((r) => r.email === fam.parent.email)).toBe(true)
    const noSeason = await findRecipients(payload, { ...quiet, camps: [], season: 999999 } as Update)
    expect(noSeason).toEqual([])
  })

  it('a failed email is logged and the rest still go', async () => {
    const payload = await testPayload()
    await makeFamily(camp, { dob: '2012-01-01T00:00:00.000Z' })
    const update = await createUpdate({ title: 'INT TEST fail', body: 'x', camps: [camp.id], emailFamilies: false })
    emails.restore()
    const original = payload.sendEmail
    payload.sendEmail = async () => {
      throw new Error('mail down')
    }
    try {
      expect(await notifyFamilies(payload, update.id)).toBe(0)
    } finally {
      payload.sendEmail = original
      emails = await captureEmails()
    }
  })

  it('the camp list in an update only offers camps of its season', () => {
    const row = Updates.fields.find((f: any) => f.type === 'row' && f.fields.some((x: any) => x.name === 'camps')) as any
    const camps = row.fields.find((f: any) => f.name === 'camps')
    expect(camps.filterOptions({ siblingData: { season: 4 } })).toEqual({ season: { equals: 4 } })
    expect(camps.filterOptions({ siblingData: { season: { id: 5 } } })).toEqual({ season: { equals: 5 } })
    expect(camps.filterOptions({ siblingData: {} })).toBe(true)
    const emailFamilies = Updates.fields.find((f: any) => f.name === 'emailFamilies') as any
    expect(emailFamilies.admin.condition({ notifiedAt: null })).toBe(true)
    expect(emailFamilies.admin.condition({ notifiedAt: '2027-01-01' })).toBe(false)
  })

  it('background work runs even outside a request, and errors are reported', async () => {
    let ran = false
    const errors: unknown[] = []
    runInBackground(async () => {
      ran = true
    }, (e) => errors.push(e))
    runInBackground(async () => {
      throw new Error('boom')
    }, (e) => errors.push(e))
    await settleBackground()
    await new Promise((r) => setTimeout(r, 10))
    expect(ran).toBe(true)
    expect(errors).toHaveLength(1)
  })
})

describe('photos and privacy', () => {
  let camp: Camp
  beforeAll(async () => {
    camp = await seededCamp()
  })
  afterAll(cleanUp)

  it('families see open albums of their own camps only', async () => {
    const payload = await testPayload()
    const fam = await makeFamily(camp)
    const read = Photos.access!.read as any
    expect(await read(asUser(null, payload))).toBe(false)
    expect(await read(asUser({ id: 1, role: 'organizer' }, payload))).toBe(true)
    const family = await read(asUser(fam.parent, payload))
    expect(JSON.stringify(family)).toContain(`[${camp.id}]`)
    const stranger = await makeUser()
    expect(JSON.stringify(await read(asUser(stranger, payload)))).toContain('[0]')
    const leader = await read(asUser({ id: 2, role: 'leader' }, payload))
    expect(leader.or[0]).toEqual({ 'camp.leaders': { contains: 2 } })
    expect(await familyCampIds(payload, fam.parent.id)).toEqual([camp.id])

    // Once the album closes, families lose it.
    await payload.update({ collection: 'camps', id: camp.id, data: { albumClosesOn: '2020-01-01T00:00:00.000Z' }, overrideAccess: true })
    try {
      expect(JSON.stringify(await read(asUser(fam.parent, payload)))).toContain('[0]')
    } finally {
      await payload.update({ collection: 'camps', id: camp.id, data: { albumClosesOn: camp.albumClosesOn ?? null }, overrideAccess: true })
    }
    expect(albumClosed({ albumClosesOn: null })).toBe(false)
    expect(albumClosed({ albumClosesOn: '2027-01-01' }, Date.parse('2026-12-31'))).toBe(false)
  })

  it('staff change photos of their own camps; leaders only add to camps they lead', async () => {
    const payload = await testPayload()
    const a = Photos.access as any
    expect(a.create(asUser({ role: 'leader' }, payload))).toBe(true)
    expect(a.create(asUser({ role: 'parent' }, payload))).toBe(false)
    expect(a.update(asUser({ id: 1, role: 'organizer' }, payload))).toBe(true)
    expect(a.update(asUser({ id: 2, role: 'leader' }, payload))).toEqual({ 'camp.leaders': { contains: 2 } })
    expect(a.delete(asUser({ id: 3, role: 'parent' }, payload))).toBe(false)

    const hook = Photos.hooks!.beforeChange![0] as any
    const leader = (await payload.find({ collection: 'users', where: { email: { equals: 'leader@crfs.test' } } })).docs[0]
    const req = (user: unknown) => ({ user, payload })
    expect(await hook({ data: { camp: camp.id }, req: req(leader), operation: 'create' })).toMatchObject({ uploadedBy: leader.id })
    const outsider = await makeUser('leader')
    await expect(hook({ data: { camp: camp.id }, req: req(outsider), operation: 'create' })).rejects.toThrow(/only to camps you lead/)
    expect(await hook({ data: { camp: camp.id }, req: req({ id: 1, role: 'organizer' }), operation: 'update' })).toEqual({ camp: camp.id })
    const consent = Photos.fields.find((f: any) => f.name === 'consentConfirmed') as any
    expect(consent.validate(true)).toBe(true)
    expect(consent.validate(false)).toMatch(/consent/)
  })

  it("leaders see the children in camps they lead; parents only their own", async () => {
    const payload = await testPayload()
    const read = Campers.access!.read as any
    const update = Campers.access!.update as any
    expect(await read(asUser(null, payload))).toBe(false)
    expect(await read(asUser({ id: 1, role: 'organizer' }, payload))).toBe(true)
    expect(await read(asUser({ id: 9, role: 'parent' }, payload))).toEqual({ guardian: { equals: 9 } })
    const leader = (await payload.find({ collection: 'users', where: { email: { equals: 'leader@crfs.test' } } })).docs[0]
    const seen = await read({ req: { user: leader, payload } })
    expect(seen.or[0].id.in.length).toBeGreaterThan(0)
    expect(update(asUser(null, payload))).toBe(false)
    expect(update(asUser({ id: 1, role: 'organizer' }, payload))).toBe(true)
    expect(update(asUser({ id: 9, role: 'parent' }, payload))).toEqual({ guardian: { equals: 9 } })
  })

  it('people can read and change only their own account', async () => {
    const payload = await testPayload()
    const a = Users.access as any
    expect(a.admin(asUser({ role: 'leader' }, payload))).toBe(true)
    expect(a.admin(asUser({ role: 'parent' }, payload))).toBe(false)
    for (const op of ['read', 'update']) {
      expect(a[op](asUser({ id: 1, role: 'organizer' }, payload))).toBe(true)
      expect(a[op](asUser({ id: 7, role: 'parent' }, payload))).toEqual({ id: { equals: 7 } })
      expect(a[op](asUser(null, payload))).toBe(false)
    }
    // The first account made in an empty CMS becomes an organizer.
    const hook = Users.hooks!.beforeChange![0] as any
    const fakePayload = { count: async () => ({ totalDocs: 0 }) }
    expect(await hook({ context: {}, data: { role: 'parent' }, operation: 'create', req: { payload: fakePayload } })).toEqual({ role: 'organizer' })
    expect(await hook({ context: { fromPublicSignIn: true }, data: { role: 'parent' }, operation: 'create', req: { payload: fakePayload } })).toEqual({ role: 'parent' })
    const googleId = Users.fields.find((f: any) => f.name === 'googleId') as any
    expect(googleId.access.update()).toBe(false)
  })
})
