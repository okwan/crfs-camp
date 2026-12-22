import { createLocalReq, type Payload, type PayloadHandler } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { adminOverview } from '@/admin/overview'
import { submitSignup, type SignupState } from '@/app/(frontend)/[locale]/sign-up/actions'
import { cancelRegistration } from '@/app/(frontend)/[locale]/tickets/[code]/actions'
import type { Camp, Camper, User } from '@/payload-types'
import { sendPaidEmail, sendTicketEmail } from '@/signup/emails'
import { markOrderPaid, orderPreview, orderSignups } from '@/signup/orders'
import { campsWithSpots, getPublishedSeason, withCampLock } from '@/signup/server'

import { captureEmails, cleanUp, form, makeFamily, makeUser, redirectOf, seededCamp, signInAs, testPayload } from './helpers'

const empty: SignupState = { errors: {} }
const KID = { firstName: 'Mia', lastName: 'Tester', dateOfBirth: '2019-03-02', allergies: 'Peanuts', photos: 'yes', video: 'no' }
type Kid = Partial<typeof KID> & { saved?: number; camps: Camp[] }

/** A filled-in form for these children; a saved child sends no name or birthday. */
const familyForm = (kids: Kid[], extra: Record<string, string> = {}) => {
  const f = form({
    locale: 'en',
    guardianName: 'Grace Tester',
    guardianPhone: '604-555-0123',
    emergencyName: 'Wei Tester',
    emergencyPhone: '604-555-0456',
    waiverAgree: 'on',
    waiverName: 'Grace Tester',
    ...extra,
  })
  kids.forEach(({ saved, camps, ...own }, i) => {
    const key = saved ? `s${saved}` : `n${i + 1}`
    f.append('kid', key)
    for (const c of camps) f.append(`${key}-camps`, String(c.id))
    const { firstName, lastName, dateOfBirth, ...rest } = { ...KID, ...own }
    for (const [k, v] of Object.entries(saved ? rest : { firstName, lastName, dateOfBirth, ...rest })) f.set(`${key}-${k}`, v)
  })
  return f
}
const answers = (camp: Camp, own: Omit<Kid, 'camps'> = {}, extra: Record<string, string> = {}) => familyForm([{ ...own, camps: [camp] }], extra)

describe('camp sign-up', () => {
  let camp: Camp
  let emails: Awaited<ReturnType<typeof captureEmails>>
  beforeAll(async () => {
    camp = await seededCamp()
    emails = await captureEmails()
  })
  afterAll(async () => {
    emails.restore()
    await cleanUp()
  })

  it('sends people who are not signed in to sign in', async () => {
    await signInAs(null)
    expect(await redirectOf(() => submitSignup(empty, answers(camp, {}, { locale: 'zh' })))).toBe('/zh/sign-in')
  })

  it('signs up a new child, saves the family details and emails the ticket', async () => {
    const payload = await testPayload()
    const parent = await makeUser()
    await signInAs(parent.email)
    const to = await redirectOf(() => submitSignup(empty, answers(camp)))
    const code = to.match(/\/en\/tickets\/(CRFS-[2-9A-HJKMNP-Z]{6})\?new=1$/)![1]
    const reg = (await payload.find({ collection: 'registrations', where: { ticketCode: { equals: code } }, depth: 1, overrideAccess: true })).docs[0]
    expect(reg).toMatchObject({ status: 'awaiting_payment', fee: camp.price, language: 'en', consent: { photos: true, video: false } })
    expect(reg.camper).toMatchObject({ firstName: 'Mia', allergies: 'Peanuts', emergencyContact: { name: 'Wei Tester' } })
    const me = await payload.findByID({ collection: 'users', id: parent.id, overrideAccess: true })
    expect(me).toMatchObject({ name: 'Grace Tester', phone: '604-555-0123' })
    const mail = emails.sent.find((m) => m.to === parent.email)!
    expect(mail.subject).toContain(code)
    expect(mail.text).toContain('payments@example.test')

    // Paid on its own, so with its own code.
    expect(reg.orderCode ?? null).toBeNull()

    // The same child again: picked from the account, but already signed up for this camp.
    const camperId = (reg.camper as { id: number }).id
    const again = await submitSignup(empty, answers(camp, { saved: camperId }))
    expect(again.errors[`s${camperId}-camps`]).toMatch(/already signed up/)
    // Typed in as a new child instead (say, after a lost connection): no second Mia.
    expect((await submitSignup(empty, answers(camp))).errors['n1-firstName']).toMatch(/already on this form or your account/)
  })

  it('signs up several children for several weeks with one signature and one payment', async () => {
    const payload = await testPayload()
    const two = await seededCamp('Theme 2')
    const { parent, camper } = await makeFamily(camp, { dob: '2018-06-01T00:00:00.000Z' })
    await signInAs(parent.email)
    const to = await redirectOf(() =>
      submitSignup(empty, familyForm([{ saved: camper.id, camps: [two], allergies: 'Bees' }, { firstName: 'Leo', camps: [two, camp], photos: 'no', video: 'yes' }])),
    )
    const orderCode = to.match(/^\/en\/payments\/(PAY-[2-9A-HJKMNP-Z]{6})\?new=1$/)![1]
    const regs = (await payload.find({ collection: 'registrations', where: { orderCode: { equals: orderCode } }, depth: 1, sort: 'id', overrideAccess: true })).docs
    expect(regs.map((r) => [(r.camper as Camper).firstName, (r.camp as Camp).name, r.fee, r.consent?.photos, r.consent?.video])).toEqual([
      ['Kit', 'Theme 2', two.price, true, false],
      ['Leo', 'Theme 1', camp.price, false, true],
      ['Leo', 'Theme 2', two.price, false, true],
    ])
    expect(new Set(regs.map((r) => r.ticketCode)).size).toBe(3)
    expect(regs.every((r) => r.waiver?.signedName === 'Grace Tester' && r.waiver.version)).toBe(true)
    // Allergies stay with each child; the emergency contact is shared.
    expect(regs.map((r) => (r.camper as Camper).allergies)).toEqual(['Bees', 'Peanuts', 'Peanuts'])
    expect(regs.map((r) => (r.camper as Camper).emergencyContact?.name)).toEqual(['Wei Tester', 'Wei Tester', 'Wei Tester'])
    // One email, with the total and the one reference.
    const mine = emails.sent.filter((m) => m.to === parent.email)
    expect(mine).toHaveLength(1)
    expect(mine[0].subject).toContain('Kit and Leo')
    expect(mine[0].text).toContain(`$${camp.price! + two.price! * 2}`)
    expect(mine[0].text).toContain(orderCode)
    // Organizers find all of them by the reference on the e-transfer.
    const found = await payload.find({ collection: 'registrations', where: { searchText: { like: orderCode } }, overrideAccess: true })
    expect(found.totalDocs).toBe(3)
  })

  it('saves nobody when one child can’t have their week', async () => {
    const payload = await testPayload()
    const teen = await seededCamp('Theme 4')
    const parent = await makeUser()
    await signInAs(parent.email)
    const res = await submitSignup(empty, familyForm([{ camps: [camp] }, { firstName: 'Leo', camps: [camp, teen] }]))
    expect(Object.keys(res.errors)).toEqual(['n2-camps'])
    expect((await payload.count({ collection: 'campers', where: { guardian: { equals: parent.id } }, overrideAccess: true })).totalDocs).toBe(0)
  })

  it('a returning child signs up for another camp with fewer questions, in Chinese', async () => {
    const payload = await testPayload()
    const { parent, camper } = await makeFamily(camp, { dob: '2017-06-01T00:00:00.000Z' })
    const musical = await seededCamp('Theme 3')
    await signInAs(parent.email)
    const to = await redirectOf(() =>
      submitSignup(empty, answers(musical, { saved: camper.id }, { locale: 'zh' })),
    )
    expect(to).toMatch(/^\/zh\/tickets\/CRFS-/)
    expect(emails.sent.at(-1)!.subject).toMatch(/[一-鿿]/)
    // Too young for this camp: the error lands on that child's weeks.
    const teen = await seededCamp('Theme 4')
    const tooYoung = await submitSignup(empty, answers(teen, { saved: camper.id }))
    expect(tooYoung.errors[`s${camper.id}-camps`]).toMatch(/ages 12–17/)
    const kids = await payload.find({ collection: 'campers', where: { guardian: { equals: parent.id } }, overrideAccess: true })
    expect(kids.totalDocs).toBe(1)
  })

  it('shows what is missing', async () => {
    await signInAs((await makeUser()).email)
    const res = await submitSignup(empty, answers(camp, { firstName: '  ', photos: '' }))
    expect(res.formError).toMatch(/Check the highlighted answers/)
    expect(res.errors).toEqual({ 'n1-firstName': 'Required.', 'n1-photos': 'Choose yes or no.' })
  })

  it('refuses a full camp', async () => {
    const payload = await testPayload()
    await payload.update({ collection: 'camps', id: camp.id, data: { capacity: 1 }, overrideAccess: true })
    try {
      await signInAs((await makeUser()).email)
      const res = await submitSignup(empty, answers(camp))
      expect(res.errors['n1-camps']).toBe('Theme 1 is full.')
      const spots = await campsWithSpots(payload, (await getPublishedSeason(payload, 'en'))!.id, 'en')
      expect(spots.find((c) => c.id === camp.id)!.spotsLeft).toBe(0)
    } finally {
      await payload.update({ collection: 'camps', id: camp.id, data: { capacity: camp.capacity ?? null }, overrideAccess: true })
    }
  })

  it('gives the last spot to only one of the families who submit at once', async () => {
    const payload = await testPayload()
    const season = (await getPublishedSeason(payload, 'en'))!
    const taken = async () => (await campsWithSpots(payload, season.id, 'en')).find((c) => c.id === camp.id)!.taken
    const before = await taken()
    await payload.update({ collection: 'camps', id: camp.id, data: { capacity: before + 1 }, overrideAccess: true })
    try {
      const parents = await Promise.all([1, 2, 3, 4].map(() => makeUser()))
      // Each request reads its sign-in from the shared test headers, so start them one by one.
      const runs: Promise<unknown>[] = []
      for (const p of parents) {
        await signInAs(p.email)
        runs.push(submitSignup(empty, answers(camp)).catch((e: { redirectTo?: string }) => e.redirectTo ?? e))
        await new Promise((r) => setTimeout(r, 5))
      }
      const results = await Promise.all(runs)
      expect(results.filter((r) => typeof r === 'string')).toHaveLength(1)
      expect(await taken()).toBe(before + 1)
      // Nothing of the others is left behind.
      const kids = await payload.count({ collection: 'campers', where: { guardian: { in: parents.map((p) => p.id) } }, overrideAccess: true })
      expect(kids.totalDocs).toBe(1)
    } finally {
      await payload.update({ collection: 'camps', id: camp.id, data: { capacity: camp.capacity ?? null }, overrideAccess: true })
    }
  })

  it('two families wanting the same weeks in a different order both get through', async () => {
    const two = await seededCamp('Theme 2')
    const runs: Promise<unknown>[] = []
    for (const camps of [[camp, two], [two, camp], [camp, two]]) {
      await signInAs((await makeUser()).email)
      runs.push(submitSignup(empty, familyForm([{ camps }])).catch((e: { redirectTo?: string }) => e.redirectTo ?? e))
      await new Promise((r) => setTimeout(r, 5))
    }
    for (const r of await Promise.all(runs)) expect(r).toMatch(/\/payments\/PAY-/)
  })

  it('checks the spot and the child again while holding the lock', async () => {
    const payload = await testPayload()
    const { parent, camper } = await makeFamily(camp, { status: 'cancelled' })
    await signInAs(parent.email)
    const send = () => submitSignup(empty, answers(camp, { saved: camper.id })).catch((e: { redirectTo?: string }) => e.redirectTo ?? e)
    // The same child sent twice at once (two tabs): one ticket.
    const results = await Promise.all([send(), send()])
    expect(results.filter((r) => typeof r === 'string')).toHaveLength(1)
    expect(results.find((r) => typeof r !== 'string')).toMatchObject({ errors: { [`s${camper.id}-camps`]: 'Kit is already signed up for Theme 1.' } })
    const regs = await payload.count({ collection: 'registrations', where: { camper: { equals: camper.id }, status: { not_equals: 'cancelled' } }, overrideAccess: true })
    expect(regs.totalDocs).toBe(1)
  })

  it('saves nothing when a step fails', async () => {
    const payload = await testPayload()
    const { parent } = await makeFamily(camp)
    await expect(
      withCampLock(payload, [camp.id], async (req) => {
        await payload.update({ collection: 'users', id: parent.id, data: { name: 'Half Saved' }, overrideAccess: true, req })
        throw new Error('stop')
      }),
    ).rejects.toThrow('stop')
    expect((await payload.findByID({ collection: 'users', id: parent.id, overrideAccess: true })).name).toBe('Robin Tester')
  })

  it('refuses another family’s child, and leaves that child alone', async () => {
    const payload = await testPayload()
    const { camper } = await makeFamily(camp)
    const other = await seededCamp('Theme 2')
    await signInAs((await makeUser()).email)
    const res = await submitSignup(empty, answers(other, { saved: camper.id, allergies: 'None' }))
    expect(res.errors.kids).toMatch(/list of children has changed/)
    expect((await payload.findByID({ collection: 'campers', id: camper.id, overrideAccess: true })).allergies ?? '').toBe('')
  })

  it('refuses a camp that has started, even while the season is open', async () => {
    const payload = await testPayload()
    const day = 24 * 60 * 60 * 1000
    await payload.update({ collection: 'camps', id: camp.id, data: { startDate: new Date(Date.now() - 2 * day).toISOString(), endDate: new Date(Date.now() + 2 * day).toISOString() }, overrideAccess: true })
    try {
      await signInAs((await makeUser()).email)
      expect((await submitSignup(empty, answers(camp))).errors['n1-camps']).toMatch(/already started/)
    } finally {
      await payload.update({ collection: 'camps', id: camp.id, data: { startDate: camp.startDate, endDate: camp.endDate }, overrideAccess: true })
    }
  })

  it('stops when no waiver has been written yet', async () => {
    const payload = await testPayload()
    const settings = await payload.findGlobal({ slug: 'signup-settings', locale: 'en' })
    await payload.updateGlobal({ slug: 'signup-settings', locale: 'en', data: { waiverText: ' ' } })
    try {
      await signInAs((await makeUser()).email)
      const res = await submitSignup(empty, answers(camp))
      expect(res.formError).toBeTruthy()
      expect(res.formError).not.toMatch(/Check the highlighted/)
    } finally {
      await payload.updateGlobal({ slug: 'signup-settings', locale: 'en', data: { waiverText: settings.waiverText } })
    }
  })

  it('goes back to the sign-up page when sign-up is closed', async () => {
    const payload = await testPayload()
    const season = (await getPublishedSeason(payload, 'en'))!
    await payload.update({ collection: 'seasons', id: season.id, data: { signupCloses: '2020-01-01T00:00:00.000Z' }, overrideAccess: true })
    try {
      await signInAs((await makeUser()).email)
      expect(await redirectOf(() => submitSignup(empty, answers(camp)))).toBe('/en/sign-up')
    } finally {
      await payload.update({ collection: 'seasons', id: season.id, data: { signupCloses: season.signupCloses ?? null }, overrideAccess: true })
    }
  })

  it('still finishes when the ticket email fails', async () => {
    const payload = await testPayload()
    await signInAs((await makeUser()).email)
    emails.restore()
    const original = payload.sendEmail
    payload.sendEmail = async () => {
      throw new Error('mail down')
    }
    try {
      expect(await redirectOf(() => submitSignup(empty, answers(camp)))).toMatch(/\/tickets\/CRFS-/)
    } finally {
      payload.sendEmail = original
      emails = await captureEmails()
    }
  })
})

describe('one payment for several sign-ups', () => {
  let camp: Camp
  let emails: Awaited<ReturnType<typeof captureEmails>>
  beforeAll(async () => {
    camp = await seededCamp()
    emails = await captureEmails()
  })
  afterAll(async () => {
    emails.restore()
    await cleanUp()
  })

  const order = async (locale = 'en') => {
    const payload = await testPayload()
    const parent = await makeUser()
    await signInAs(parent.email)
    const two = await seededCamp('Theme 2')
    const to = await redirectOf(() => submitSignup(empty, familyForm([{ camps: [camp, two] }, { firstName: 'Leo', camps: [camp] }], { locale })))
    const orderCode = to.match(/PAY-\w+/)![0]
    return { payload, parent, orderCode, regs: await orderSignups(payload, orderCode, 'en') }
  }
  const call = (handler: PayloadHandler, payload: Payload, user: User, id: number) =>
    createLocalReq({ user: user as never }, payload).then((req) => handler(Object.assign(req, { routeParams: { id: String(id) } })))

  it('an organizer marks them all paid at once, and the family gets one email', async () => {
    const { payload, parent, orderCode, regs } = await order('zh')
    const organizer = await makeUser('organizer')
    // One was cancelled before paying: the total no longer includes it, and it stays cancelled.
    await payload.update({ collection: 'registrations', id: regs[2].id, data: { status: 'cancelled' }, overrideAccess: true })
    const preview = await (await call(orderPreview, payload, organizer, regs[0].id)).json()
    expect(preview).toMatchObject({ orderCode, waiting: 2, due: regs[0].fee! + regs[1].fee! })
    expect(preview.signups).toHaveLength(3)

    const before = emails.sent.length
    expect(await (await call(markOrderPaid, payload, organizer, regs[1].id)).json()).toEqual({ paid: 2 })
    const after = await orderSignups(payload, orderCode, 'en')
    expect(after.map((r) => r.status)).toEqual(['paid', 'paid', 'cancelled'])
    expect(after[0].paidAt).toBeTruthy()
    const sent = emails.sent.slice(before)
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ to: parent.email })
    expect(sent[0].subject).toContain('已收到付款')
    expect(sent[0].text).toContain(`/zh/payments/${orderCode}`)
    // Pressed again: nothing left to mark, no second email.
    expect(await (await call(markOrderPaid, payload, organizer, regs[0].id)).json()).toEqual({ paid: 0 })
    expect(emails.sent).toHaveLength(before + 1)
  })

  it('is for organizers only, and only for sign-ups paid together', async () => {
    const { payload, parent, orderCode, regs } = await order()
    for (const who of [parent, await makeUser('leader')]) {
      expect((await call(markOrderPaid, payload, who, regs[0].id)).status).toBe(403)
      expect((await call(orderPreview, payload, who, regs[0].id)).status).toBe(403)
    }
    expect((await orderSignups(payload, orderCode, 'en')).every((r) => r.status === 'awaiting_payment')).toBe(true)
    const organizer = await makeUser('organizer')
    const alone = await makeFamily(camp)
    expect((await call(markOrderPaid, payload, organizer, alone.reg.id)).status).toBe(404)
    expect((await call(orderPreview, payload, organizer, 999999)).status).toBe(404)
  })

  it('still marks them paid when the email fails, and marks none when saving fails', async () => {
    const { payload, orderCode, regs } = await order()
    const organizer = await makeUser('organizer')
    const update = payload.update
    let calls = 0
    payload.update = ((args: never) => (++calls === 2 ? Promise.reject(new Error('db down')) : update.call(payload, args))) as never
    try {
      await expect(call(markOrderPaid, payload, organizer, regs[0].id)).rejects.toThrow('db down')
    } finally {
      payload.update = update
    }
    expect((await orderSignups(payload, orderCode, 'en')).every((r) => r.status === 'awaiting_payment')).toBe(true)

    emails.restore()
    const original = payload.sendEmail
    payload.sendEmail = async () => {
      throw new Error('mail down')
    }
    try {
      expect(await (await call(markOrderPaid, payload, organizer, regs[0].id)).json()).toEqual({ paid: 3 })
    } finally {
      payload.sendEmail = original
      emails = await captureEmails()
    }
  })
})

describe('tickets', () => {
  let camp: Camp
  let emails: Awaited<ReturnType<typeof captureEmails>>
  beforeAll(async () => {
    camp = await seededCamp()
    emails = await captureEmails()
  })
  afterAll(async () => {
    emails.restore()
    await cleanUp()
  })

  it('a family can cancel before camp; paid ones are flagged for a refund', async () => {
    const payload = await testPayload()
    const { parent, reg } = await makeFamily(camp, { status: 'paid' })
    await signInAs(null)
    expect(await redirectOf(() => cancelRegistration(form({ locale: 'zh', code: reg.ticketCode })))).toBe('/zh/sign-in')
    // Someone else can't cancel it.
    await signInAs((await makeUser()).email)
    await redirectOf(() => cancelRegistration(form({ code: reg.ticketCode })))
    expect((await payload.findByID({ collection: 'registrations', id: reg.id, overrideAccess: true })).status).toBe('paid')

    await signInAs(parent.email)
    expect(await redirectOf(() => cancelRegistration(form({ locale: 'en', code: reg.ticketCode })))).toBe(`/en/tickets/${reg.ticketCode}`)
    const done = await payload.findByID({ collection: 'registrations', id: reg.id, overrideAccess: true })
    expect(done.status).toBe('cancelled')
    expect(done.organizerNotes).toMatch(/Cancelled by family on \d{4}-\d{2}-\d{2} \(was paid: refund needed\)/)
    // The paid date stays, so the refund that's owed can be found; the camp inbox hears about it.
    expect(done.paidAt).toBeTruthy()
    const mail = emails.sent.find((m) => m.subject.includes(reg.ticketCode) && m.subject.startsWith('Refund to send'))!
    expect(mail.text).toContain(parent.email)
    expect(mail.text).toContain(`/admin/collections/registrations/${reg.id}`)

    const organizer = await makeUser('organizer')
    const before = (await adminOverview(payload, organizer)).refundsDue
    expect(before).toBeGreaterThanOrEqual(1)
    await payload.update({ collection: 'registrations', id: reg.id, data: { refundedAt: new Date().toISOString() }, overrideAccess: true })
    expect((await adminOverview(payload, organizer)).refundsDue).toBe(before - 1)
    // Signed up again after all: waiting to pay, with no old payment or refund.
    const back = await payload.update({ collection: 'registrations', id: reg.id, data: { status: 'awaiting_payment' }, overrideAccess: true })
    expect([back.paidAt ?? null, back.refundedAt ?? null]).toEqual([null, null])
  })

  it('cancelling an unpaid sign-up owes nothing, and a failed refund email does not stop a cancellation', async () => {
    const payload = await testPayload()
    const unpaid = await makeFamily(camp)
    await signInAs(unpaid.parent.email)
    const count = emails.sent.length
    await redirectOf(() => cancelRegistration(form({ locale: 'en', code: unpaid.reg.ticketCode })))
    expect(emails.sent).toHaveLength(count)
    expect((await payload.findByID({ collection: 'registrations', id: unpaid.reg.id, overrideAccess: true })).paidAt ?? null).toBeNull()

    const paid = await makeFamily(camp, { status: 'paid' })
    await signInAs(paid.parent.email)
    emails.restore()
    const original = payload.sendEmail
    payload.sendEmail = async () => {
      throw new Error('mail down')
    }
    try {
      await redirectOf(() => cancelRegistration(form({ locale: 'en', code: paid.reg.ticketCode })))
      expect((await payload.findByID({ collection: 'registrations', id: paid.reg.id, overrideAccess: true })).status).toBe('cancelled')
    } finally {
      payload.sendEmail = original
      emails = await captureEmails()
    }
  })

  it('emails the family when an organizer marks it paid, once', async () => {
    const payload = await testPayload()
    const { parent, reg } = await makeFamily(camp, { language: 'zh' })
    await payload.update({ collection: 'registrations', id: reg.id, data: { status: 'paid' }, overrideAccess: true })
    const paid = await payload.findByID({ collection: 'registrations', id: reg.id, overrideAccess: true })
    expect(paid.paidAt).toBeTruthy()
    await payload.update({ collection: 'registrations', id: reg.id, data: { organizerNotes: 'thanks' }, overrideAccess: true })
    const mine = emails.sent.filter((m) => m.to === parent.email)
    expect(mine).toHaveLength(1)
    expect(mine[0].text).toContain(`/zh/tickets/${reg.ticketCode}`)
  })

  it('logs, rather than fails, when the paid email cannot go', async () => {
    const payload = await testPayload()
    const { reg } = await makeFamily(camp)
    emails.restore()
    const original = payload.sendEmail
    payload.sendEmail = async () => {
      throw new Error('mail down')
    }
    try {
      const saved = await payload.update({ collection: 'registrations', id: reg.id, data: { status: 'paid' }, overrideAccess: true })
      expect(saved.status).toBe('paid')
    } finally {
      payload.sendEmail = original
      emails = await captureEmails()
    }
  })

  it('deleting a sign-up deletes its attendance marks', async () => {
    const payload = await testPayload()
    const { reg, camper } = await makeFamily(camp)
    await payload.create({
      collection: 'attendance',
      overrideAccess: true,
      data: { date: '2027-07-05', status: 'present', registration: reg.id, camp: camp.id, camper: camper.id },
    })
    await payload.delete({ collection: 'registrations', id: reg.id, overrideAccess: true })
    const left = await payload.find({ collection: 'attendance', where: { registration: { equals: reg.id } }, overrideAccess: true })
    expect(left.totalDocs).toBe(0)
  })

  it('ticket emails say how to pay, or that payment details are coming', async () => {
    const payload = await testPayload()
    const base = { to: 'x@example.test', code: 'CRFS-ABCDEF', camperName: 'Kit', campName: 'Theme 1', startDate: camp.startDate, endDate: camp.endDate }
    await sendTicketEmail(payload, { ...base, locale: 'en', fee: 150, paymentEmail: 'pay@example.test' })
    expect(emails.sent.at(-1)!.text).toContain('pay@example.test')
    await sendTicketEmail(payload, { ...base, locale: 'zh', fee: null, paymentEmail: null })
    expect(emails.sent.at(-1)!.text).not.toContain('pay@example.test')
    await sendPaidEmail(payload, { ...base, locale: 'en' })
    expect(emails.sent.at(-1)!.html).toContain('/en/tickets/CRFS-ABCDEF')
  })
})
