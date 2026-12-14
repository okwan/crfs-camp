import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { adminOverview, currentSeason, fullness } from '@/admin/overview'
import { exportSignups, fileSlug, SHEET_HEADER, signupSheet } from '@/admin/signupSheet'
import { adminText } from '@/admin/text'
import type { Camp, User } from '@/payload-types'

import { cleanUp, makeFamily, makeUser, seededCamp, testPayload } from './helpers'

/* eslint-disable @typescript-eslint/no-explicit-any */
const exportReq = async (user: unknown, camp: string | number | null) => {
  const payload = await testPayload()
  const url = camp == null ? 'http://localhost/api/registrations/export' : `http://localhost/api/registrations/export?camp=${camp}`
  return exportSignups({ user, payload, url } as any)
}

describe('CMS home page numbers', () => {
  let camp: Camp
  let organizer: User
  beforeAll(async () => {
    camp = await seededCamp('Musical Theatre')
    organizer = await makeUser('organizer')
  })
  afterAll(cleanUp)

  it('uses the newest published season', async () => {
    const payload = await testPayload()
    const season = await currentSeason(payload)
    expect(season?.status).toBe('published')
  })

  it('counts paid and waiting sign-ups per camp, leaving out cancelled ones', async () => {
    const payload = await testPayload()
    const before = (await adminOverview(payload, organizer)).camps.find((c) => c.id === camp.id)!
    await makeFamily(camp, { status: 'paid' })
    await makeFamily(camp)
    await makeFamily(camp, { status: 'cancelled' })
    const o = await adminOverview(payload, organizer)
    const card = o.camps.find((c) => c.id === camp.id)!
    expect(card.paid - before.paid).toBe(1)
    expect(card.waiting - before.waiting).toBe(1)
    expect(card.signedUp - before.signedUp).toBe(2)
    expect(o.waitingTotal).toBeGreaterThanOrEqual(1)
    expect(o.season?.name).toBeTruthy()
  })

  it('shows leaders only the camps they lead, and no organizer to-dos', async () => {
    const payload = await testPayload()
    const leader = await makeUser('leader')
    expect((await adminOverview(payload, leader)).camps).toHaveLength(0)
    await payload.update({ collection: 'camps', id: camp.id, data: { leaders: [...(camp.leaders ?? []), leader.id] as never }, overrideAccess: true })
    try {
      const o = await adminOverview(payload, leader, 'zh')
      expect(o.camps.map((c) => c.id)).toEqual([camp.id])
      expect(o.waitingTotal).toBe(0)
      expect(o.starsToApprove).toBe(0)
    } finally {
      await payload.update({ collection: 'camps', id: camp.id, data: { leaders: camp.leaders as never }, overrideAccess: true })
    }
  })

  it('works out how full a camp is', () => {
    expect(fullness({ signedUp: 15, capacity: 30 })).toBe(50)
    expect(fullness({ signedUp: 40, capacity: 30 })).toBe(100)
    expect(fullness({ signedUp: 4, capacity: null })).toBe(0)
  })

  it('has every home page word in both languages', () => {
    const en = adminText('en').home
    const zh = adminText('zh').home
    expect(Object.keys(zh).sort()).toEqual(Object.keys(en).sort())
    expect(en.hi('Ann')).toContain('Ann')
    expect(zh.hi('Ann')).toContain('Ann')
    expect(en.waiting(1)).toMatch(/^sign-up /)
    expect(en.waiting(2)).toMatch(/^sign-ups /)
    expect(en.stars(1)).toMatch(/entry/)
    expect(en.stars(3)).toMatch(/entries/)
    expect(zh.waiting(2)).toContain('报名')
    expect(zh.stars(2)).toContain('审核')
    expect(en.paid(2) + en.waitingShort(1) + zh.paid(2) + zh.waitingShort(1)).toContain('2')
  })
})

describe('sign-up list download', () => {
  let camp: Camp
  beforeAll(async () => {
    camp = await seededCamp('Teen Performance Lab')
  })
  afterAll(cleanUp)

  it('lists each child with what staff need, cancelled sign-ups last', async () => {
    const payload = await testPayload()
    const paid = await makeFamily(camp, { status: 'paid', dob: '2012-01-01T00:00:00.000Z', language: 'zh' })
    await makeFamily(camp, { status: 'cancelled', dob: '2012-01-01T00:00:00.000Z' })
    const rows = await signupSheet({ payload } as any, camp)
    expect(rows[0]).toEqual(SHEET_HEADER)
    const mine = rows.find((r) => r[0] === paid.reg.ticketCode)!
    expect(mine[1]).toBe('Paid')
    expect(mine[12]).toBe(paid.parent.email)
    expect(mine[14]).toBe('中文')
    expect(mine[15]).toBe('Yes')
    expect(mine[16]).toBe('No')
    expect(rows.at(-1)![1]).toBe('Cancelled')
  })

  it('downloads as a CSV file for organizers and the camp’s leaders only', async () => {
    const payload = await testPayload()
    const organizer = await makeUser('organizer')
    const res = await exportReq(organizer, camp.id)
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Disposition')).toContain('signups-teen-performance-lab.csv')
    expect(await res.text()).toContain('Ticket,Status')

    expect((await exportReq(await makeUser('parent'), camp.id)).status).toBe(403)
    expect((await exportReq(null, camp.id)).status).toBe(403)
    expect((await exportReq(organizer, null)).status).toBe(404)
    expect((await exportReq(organizer, 999999)).status).toBe(404)

    const stranger = await makeUser('leader')
    expect((await exportReq(stranger, camp.id)).status).toBe(404)
    await payload.update({ collection: 'camps', id: camp.id, data: { leaders: [...(camp.leaders ?? []), stranger.id] as never }, overrideAccess: true })
    try {
      expect((await exportReq(stranger, camp.id)).status).toBe(200)
    } finally {
      await payload.update({ collection: 'camps', id: camp.id, data: { leaders: camp.leaders as never }, overrideAccess: true })
    }
  })

  it('makes a safe file name', () => {
    expect(fileSlug('Junior Stars!', 3)).toBe('junior-stars')
    expect(fileSlug('少年明星', 3)).toBe('camp-3')
  })
})

describe('finding a sign-up by name, email or ticket', () => {
  afterAll(cleanUp)

  it('stores the words and keeps them current when the child or parent changes', async () => {
    const payload = await testPayload()
    const camp = await seededCamp('Junior Stars')
    const fam = await makeFamily(camp)
    const read = async () =>
      (await payload.findByID({ collection: 'registrations', id: fam.reg.id, depth: 0, overrideAccess: true })).searchText
    expect(await read()).toContain(fam.reg.ticketCode)
    expect(await read()).toContain(fam.parent.email)
    expect(await read()).toContain('Kit Tester')

    await payload.update({ collection: 'campers', id: fam.camper.id, data: { firstName: 'Marlowe' }, overrideAccess: true })
    expect(await read()).toContain('Marlowe Tester')
    await payload.update({ collection: 'users', id: fam.parent.id, data: { name: 'Jordan Zed' }, overrideAccess: true })
    expect(await read()).toContain('Jordan Zed')
    // A change that doesn't touch names leaves the sign-ups alone.
    await payload.update({ collection: 'users', id: fam.parent.id, data: { preferredLanguage: 'zh' }, overrideAccess: true })
    expect(await read()).toContain('Jordan Zed')

    const found = await payload.find({ collection: 'registrations', where: { searchText: { like: 'jordan zed' } }, overrideAccess: true, depth: 0 })
    expect(found.docs.map((d) => d.id)).toContain(fam.reg.id)
  })

  it('copes with a missing child or parent', async () => {
    const payload = await testPayload()
    const { searchTextFor } = await import('@/admin/signupSearch')
    expect(await searchTextFor(payload, { ticketCode: 'CRFS-X', camper: 999999, guardian: null })).toBe('CRFS-X')
  })
})

describe('posting an update safely', () => {
  let camp: Camp
  let emails: Awaited<ReturnType<typeof import('./helpers').captureEmails>>
  beforeAll(async () => {
    camp = await seededCamp('Musical Theatre')
    emails = await (await import('./helpers')).captureEmails()
  })
  afterAll(async () => {
    emails.restore()
    await cleanUp()
  })

  const call = async (handler: any, user: unknown, body: unknown) => {
    const payload = await testPayload()
    return handler({ user, payload, json: async () => body } as any) as Promise<Response>
  }

  it('does not email families unless the organizer ticks the box', async () => {
    const { Updates } = await import('@/collections/Updates')
    const field = Updates.fields.find((f: any) => f.name === 'emailFamilies') as any
    expect(field.defaultValue).toBe(false)
  })

  it('says how many families an update would reach, and how many read Chinese', async () => {
    const { updateAudience } = await import('@/admin/updateTools')
    const organizer = await makeUser('organizer')
    const before = await (await call(updateAudience, organizer, { season: camp.season, camps: [camp.id] })).json()
    await makeFamily(camp, { language: 'zh' })
    await makeFamily(camp, { status: 'cancelled' })
    const after = await (await call(updateAudience, organizer, { season: camp.season, camps: [camp.id] })).json()
    expect(after.families - before.families).toBe(1)
    expect(after.chinese - before.chinese).toBe(1)
    expect(await (await call(updateAudience, organizer, { camps: [camp.id] })).json()).toEqual({ families: 0, chinese: 0 })
    expect(await (await call(updateAudience, organizer, null)).json()).toEqual({ families: 0, chinese: 0 })
    expect((await call(updateAudience, await makeUser('leader'), {})).status).toBe(403)
  })

  it('sends a test only to the organizer, marked as a test', async () => {
    const { updateTestEmail } = await import('@/admin/updateTools')
    const organizer = await makeUser('organizer')
    const res = await call(updateTestEmail, organizer, { title: 'Rain', body: 'Indoors.\n\nBring shoes.', urgent: true, locale: 'zh' })
    expect(res.status).toBe(200)
    expect((await res.json()).to).toBe(organizer.email)
    const mail = emails.sent.find((m) => m.to === organizer.email)!
    expect(mail.subject).toMatch(/^\[TEST\] CRFS 营会重要通知/)
    expect(mail.html).toContain('<p>Bring shoes.</p>')

    expect((await call(updateTestEmail, organizer, { title: 'No body' })).status).toBe(400)
    expect((await call(updateTestEmail, await makeUser('parent'), { title: 'x', body: 'y' })).status).toBe(403)
    const bad = await updateTestEmail({ user: organizer, payload: await testPayload(), json: async () => { throw new Error('bad json') } } as any)
    expect(bad.status).toBe(400)
  })
})
