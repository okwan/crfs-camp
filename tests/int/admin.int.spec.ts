import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { adminOverview, currentSeason, fullness } from '@/admin/overview'
import { uploadCamps } from '@/admin/photoUpload'
import { exportSignups, fileSlug, SHEET_HEADER, signupSheet } from '@/admin/signupSheet'
import { erasePreview } from '@/admin/eraseFamily'
import { adminText, eraseText } from '@/admin/text'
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
    camp = await seededCamp('Theme 3')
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
    expect([en.refunds(1), en.refunds(2), zh.refunds(1)]).toEqual(['refund to send', 'refunds to send', '笔退款待处理'])
    expect(en.paid(2) + en.waitingShort(1) + zh.paid(2) + zh.waitingShort(1)).toContain('2')
  })
})

describe('deleting a family’s data', () => {
  let camp: Camp
  beforeAll(async () => {
    camp = await seededCamp('Theme 3')
  })
  afterAll(cleanUp)

  const withMark = async () => {
    const payload = await testPayload()
    const f = await makeFamily(camp, { status: 'paid' })
    await payload.create({ collection: 'attendance', overrideAccess: true, data: { date: '2027-07-19', status: 'present', registration: f.reg.id, camp: camp.id, camper: f.camper.id } })
    return f
  }
  const left = async (parentId: number, camperId: number) => {
    const payload = await testPayload()
    const n = async (collection: 'users' | 'campers' | 'registrations' | 'attendance' | 'votes' | 'stars', where: any) => (await payload.count({ collection, where, overrideAccess: true })).totalDocs
    return {
      users: await n('users', { id: { equals: parentId } }),
      campers: await n('campers', { id: { equals: camperId } }),
      registrations: await n('registrations', { guardian: { equals: parentId } }),
      attendance: await n('attendance', { camper: { equals: camperId } }),
      stars: await n('stars', { guardian: { equals: parentId } }),
      votes: await n('votes', { voter: { equals: parentId } }),
    }
  }

  it('removes a parent with their children, sign-ups, marks, stars and votes', async () => {
    const payload = await testPayload()
    const { parent, camper } = await withMark()
    const contest = (await payload.find({ collection: 'contests', limit: 1, depth: 0, overrideAccess: true })).docs[0]
    const voted = (await payload.find({ collection: 'stars', where: { status: { equals: 'approved' } }, limit: 1, depth: 0, overrideAccess: true })).docs[0]
    await payload.create({ collection: 'stars', overrideAccess: true, data: { contest: contest.id, guardian: parent.id, status: 'draft', starName: 'Test Star', creatorName: 'Kit', choices: {} } })
    await payload.create({ collection: 'votes', overrideAccess: true, data: { contest: contest.id, star: voted.id, voter: parent.id } })
    expect(await left(parent.id, camper.id)).toEqual({ users: 1, campers: 1, registrations: 1, attendance: 1, stars: 1, votes: 1 })
    await payload.delete({ collection: 'users', id: parent.id, overrideAccess: true })
    expect(await left(parent.id, camper.id)).toEqual({ users: 0, campers: 0, registrations: 0, attendance: 0, stars: 0, votes: 0 })
  })

  it('removes one child and keeps the parent', async () => {
    const payload = await testPayload()
    const { parent, camper } = await withMark()
    await payload.delete({ collection: 'campers', id: camper.id, overrideAccess: true })
    expect(await left(parent.id, camper.id)).toMatchObject({ users: 1, campers: 0, registrations: 0, attendance: 0 })
  })

  it('tells organizers, and nobody else, what will go', async () => {
    const payload = await testPayload()
    const { parent, camper, reg } = await withMark()
    await payload.update({ collection: 'registrations', id: reg.id, data: { status: 'cancelled' }, overrideAccess: true })
    const organizer = await makeUser('organizer')
    const ask = (kind: 'users' | 'campers', user: unknown, id: number | string) => erasePreview(kind)({ user, payload, routeParams: { id } } as any)
    expect((await ask('users', parent, parent.id)).status).toBe(403)
    expect((await ask('users', organizer, 'x')).status).toBe(404)
    expect(await (await ask('users', organizer, parent.id)).json()).toEqual({ children: 1, signups: 1, marks: 1, stars: 0, refunds: 1 })
    expect(await (await ask('campers', organizer, camper.id)).json()).toEqual({ children: 0, signups: 1, marks: 1, stars: 0, refunds: 1 })
  })

  it('has its words in both languages', () => {
    const c = { children: 1, signups: 2, marks: 1, stars: 2 }
    expect(eraseText('en').counts(c)).toBe('1 child, 2 sign-ups, 1 attendance mark, 2 Build-A-Star entries')
    expect(eraseText('zh').counts({ ...c, children: 0, stars: 0 })).toBe('2 份报名、1 条点名记录')
    expect(eraseText('en').refund(1) + eraseText('en').refund(2) + eraseText('zh').refund(2)).toMatch(/hasn’t.*haven’t.*2/)
    expect(Object.keys(eraseText('zh')).sort()).toEqual(Object.keys(eraseText('en')).sort())
  })
})

describe('adding photos in the CMS', () => {
  let camp: Camp
  beforeAll(async () => {
    camp = await seededCamp('Theme 3')
  })
  afterAll(cleanUp)

  it('offers organizers every camp this season, each with who must stay out of photos', async () => {
    const payload = await testPayload()
    const organizer = await makeUser('organizer')
    const { reg, camper } = await makeFamily(camp)
    await makeFamily(camp, { status: 'cancelled' }).then(({ reg: r }) =>
      payload.update({ collection: 'registrations', id: r.id, data: { consent: { photos: false } }, overrideAccess: true }),
    )
    await payload.update({ collection: 'registrations', id: reg.id, data: { consent: { photos: false } }, overrideAccess: true })
    const camps = await uploadCamps(payload, organizer)
    const season = await currentSeason(payload)
    const all = await payload.find({ collection: 'camps', where: { season: { equals: season!.id } }, pagination: false, depth: 0, overrideAccess: true })
    expect(camps.map((c) => c.id).sort()).toEqual(all.docs.map((c) => c.id).sort())
    const mine = camps.find((c) => c.id === camp.id)!
    const name = `${camper.firstName} ${camper.lastName}`
    // The cancelled sign-up's child doesn't count; this one does, once.
    expect(mine.noConsent.filter((n) => n === name)).toHaveLength(1)
  })

  it('offers leaders only the camps they lead, and parents nothing', async () => {
    const payload = await testPayload()
    const leader = await makeUser('leader')
    expect(await uploadCamps(payload, leader)).toEqual([])
    expect(await uploadCamps(payload, await makeUser('parent'))).toEqual([])
    await payload.update({ collection: 'camps', id: camp.id, data: { leaders: [...(camp.leaders ?? []), leader.id] as never }, overrideAccess: true })
    try {
      const camps = await uploadCamps(payload, leader, 'zh')
      expect(camps.map((c) => c.id)).toEqual([camp.id])
      expect(camps[0].name).toBeTruthy()
    } finally {
      await payload.update({ collection: 'camps', id: camp.id, data: { leaders: camp.leaders as never }, overrideAccess: true })
    }
  })
})

describe('sign-up list download', () => {
  let camp: Camp
  beforeAll(async () => {
    camp = await seededCamp('Theme 4')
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
    expect(res.headers.get('Content-Disposition')).toContain('signups-theme-4.csv')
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
    const camp = await seededCamp('Theme 1')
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
    camp = await seededCamp('Theme 3')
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

describe('copying a season to next year', () => {
  afterAll(cleanUp)

  it('copies the season and its camps in both languages as a draft, dates 52 weeks on', async () => {
    const payload = await testPayload()
    const { copySeasonHandler, nextYear } = await import('@/admin/copySeason')
    // A throwaway season far in the future, so the seeded one is left alone.
    const year = 2090 + Math.floor(Math.random() * 5)
    const src = await payload.create({ collection: 'seasons', locale: 'en', overrideAccess: true, data: { name: `Summer ${year}`, year, status: 'published', signupOpens: `${year}-03-01T08:00:00.000Z` } })
    await payload.update({ collection: 'seasons', id: src.id, locale: 'zh', data: { name: `${year} 夏季` }, overrideAccess: true })
    const camp = await payload.create({
      collection: 'camps',
      locale: 'en',
      overrideAccess: true,
      data: { season: src.id, name: 'Copy Camp', startDate: `${year}-07-05T00:00:00.000Z`, endDate: `${year}-07-09T00:00:00.000Z`, price: 99, schedule: [{ day: 1, theme: 'Hello', items: [{ start: '09:00', activity: 'Games' }] }] },
    })
    await payload.update({ collection: 'camps', id: camp.id, locale: 'zh', data: { name: '复制营', schedule: [{ id: camp.schedule![0].id, day: 1, theme: '你好', items: [{ id: camp.schedule![0].items![0].id, start: '09:00', activity: '游戏' }] }] }, overrideAccess: true })

    const organizer = await makeUser('organizer')
    const call = (id: number, user: unknown = organizer) => copySeasonHandler({ user, payload, routeParams: { id: String(id) } } as any) as Promise<Response>
    const created: number[] = []
    try {
      const res = await call(src.id)
      expect(res.status).toBe(201)
      const out = await res.json()
      created.push(out.id)
      expect(out).toMatchObject({ year: year + 1, camps: 1 })

      const en = await payload.findByID({ collection: 'seasons', id: out.id, locale: 'en', overrideAccess: true })
      const zh = await payload.findByID({ collection: 'seasons', id: out.id, locale: 'zh', overrideAccess: true })
      expect(en.name).toBe(`Summer ${year + 1}`)
      expect(zh.name).toBe(`${year + 1} 夏季`)
      expect(en.status).toBe('draft')
      expect(en.signupOpens).toBe(nextYear(src.signupOpens))

      const copies = await payload.find({ collection: 'camps', where: { season: { equals: out.id } }, locale: 'zh', overrideAccess: true })
      expect(copies.docs).toHaveLength(1)
      const c = copies.docs[0]
      expect(c.name).toBe('复制营')
      expect(c.schedule?.[0].theme).toBe('你好')
      expect(c.schedule?.[0].items?.[0].activity).toBe('游戏')
      expect(c.price).toBe(99)
      expect(new Date(c.startDate).getUTCDay()).toBe(new Date(camp.startDate).getUTCDay())
      expect(c.startDate).toBe(nextYear(camp.startDate))

      // A second copy would clash with the one just made.
      expect((await call(src.id)).status).toBe(409)
      expect((await call(999999)).status).toBe(404)
      expect((await call(src.id, await makeUser('leader'))).status).toBe(403)
      expect(nextYear(null)).toBeNull()
    } finally {
      for (const id of [src.id, ...created]) {
        await payload.delete({ collection: 'camps', where: { season: { equals: id } }, overrideAccess: true })
        await payload.delete({ collection: 'seasons', id, overrideAccess: true })
      }
    }
  })

  it('names a season with no year in it by adding the year', async () => {
    const payload = await testPayload()
    const { copySeasonToNextYear } = await import('@/admin/copySeason')
    const year = 2080 + Math.floor(Math.random() * 5)
    const src = await payload.create({ collection: 'seasons', locale: 'en', overrideAccess: true, data: { name: 'Summer camps', year, status: 'draft' } })
    const out = await copySeasonToNextYear(payload, src.id)
    try {
      const en = await payload.findByID({ collection: 'seasons', id: (out as { id: number }).id, locale: 'en', overrideAccess: true })
      expect(en.name).toBe(`Summer camps ${year + 1}`)
    } finally {
      await payload.delete({ collection: 'seasons', id: (out as { id: number }).id, overrideAccess: true })
      await payload.delete({ collection: 'seasons', id: src.id, overrideAccess: true })
    }
  })
})

describe('the CMS in Chinese', () => {
  it('has Chinese for every label, choice and help line', async () => {
    const { missing, both } = await import('@/admin/localizeAdmin')
    await import('@/payload.config')
    expect([...missing]).toEqual([])
    // Words without Chinese stay English and are noted, so this test catches them.
    expect(both('Zzz not translated')).toBe('Zzz not translated')
    expect(missing.has('Zzz not translated')).toBe(true)
    expect(both({ en: 'A', zh: '甲' })).toEqual({ en: 'A', zh: '甲' })
    expect(both('Signup Opens')).toEqual({ en: 'Sign-up opens', zh: '开始报名' })
    missing.clear()
  })

  it('labels the plain lists in both languages', async () => {
    const config = await (await import('@/payload.config')).default
    const users = config.collections.find((c) => c.slug === 'users')!
    expect(users.labels.plural).toEqual({ en: 'People', zh: '人员' })
    const camps = config.collections.find((c) => c.slug === 'camps')!
    const start = camps.fields.flatMap((f: any) => (f.type === 'row' ? f.fields : [f])).find((f: any) => f.name === 'startDate') as any
    expect(start.label).toEqual({ en: 'Start date', zh: '开始日期' })
  })
})
