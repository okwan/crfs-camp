import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { adminOverview } from '@/admin/overview'
import { submitSignup, type SignupState } from '@/app/(frontend)/[locale]/sign-up/actions'
import { cancelRegistration } from '@/app/(frontend)/[locale]/tickets/[code]/actions'
import type { Camp } from '@/payload-types'
import { sendPaidEmail, sendTicketEmail } from '@/signup/emails'
import { campsWithSpots, getPublishedSeason, withCampLock } from '@/signup/server'

import { captureEmails, cleanUp, form, makeFamily, makeUser, redirectOf, seededCamp, signInAs, testPayload } from './helpers'

const empty: SignupState = { errors: {}, values: {} }
const answers = (camp: Camp, extra: Record<string, string> = {}) =>
  form({
    locale: 'en',
    campId: String(camp.id),
    camper: 'new',
    firstName: 'Mia',
    lastName: 'Tester',
    dateOfBirth: '2019-03-02',
    allergies: 'Peanuts',
    guardianName: 'Grace Tester',
    guardianPhone: '604-555-0123',
    emergencyName: 'Wei Tester',
    emergencyPhone: '604-555-0456',
    photos: 'yes',
    video: 'no',
    waiverAgree: 'on',
    waiverName: 'Grace Tester',
    ...extra,
  })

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
    expect(await redirectOf(() => submitSignup(empty, answers(camp, { locale: 'zh' })))).toBe('/zh/sign-in')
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

    // The same child again: picked from the account, but already signed up for this camp.
    const camperId = String((reg.camper as { id: number }).id)
    const again = await submitSignup(empty, answers(camp, { camper: camperId, firstName: '', lastName: '', dateOfBirth: '' }))
    expect(again.errors.camper).toMatch(/already signed up/)

    // A child id from someone else's account is treated as a new child.
    const other = await submitSignup(empty, answers(camp, { camper: '999999', firstName: '' }))
    expect(other.values.camper).toBe('new')
    expect(other.errors.firstName).toBe('Required.')
  })

  it('a returning child signs up for another camp with fewer questions, in Chinese', async () => {
    const payload = await testPayload()
    const { parent, camper } = await makeFamily(camp, { dob: '2017-06-01T00:00:00.000Z' })
    const musical = await seededCamp('Theme 3')
    await signInAs(parent.email)
    const to = await redirectOf(() =>
      submitSignup(empty, answers(musical, { locale: 'zh', camper: String(camper.id), firstName: '', lastName: '', dateOfBirth: '' })),
    )
    expect(to).toMatch(/^\/zh\/tickets\/CRFS-/)
    expect(emails.sent.at(-1)!.subject).toMatch(/[一-鿿]/)
    // Too young for this camp: the error lands on the child picker.
    const teen = await seededCamp('Theme 4')
    const tooYoung = await submitSignup(empty, answers(teen, { camper: String(camper.id), firstName: '', lastName: '', dateOfBirth: '' }))
    expect(tooYoung.errors.camper).toMatch(/ages 12–17/)
    const kids = await payload.find({ collection: 'campers', where: { guardian: { equals: parent.id } }, overrideAccess: true })
    expect(kids.totalDocs).toBe(1)
  })

  it('shows what is missing and keeps the answers', async () => {
    await signInAs((await makeUser()).email)
    const res = await submitSignup(empty, answers(camp, { firstName: '  ', photos: '' }))
    expect(res.formError).toMatch(/Check the highlighted answers/)
    expect(res.errors).toEqual({ firstName: 'Required.', photos: 'Choose yes or no.' })
    expect(res.values.lastName).toBe('Tester')
  })

  it('refuses a full camp', async () => {
    const payload = await testPayload()
    await payload.update({ collection: 'camps', id: camp.id, data: { capacity: 1 }, overrideAccess: true })
    try {
      await signInAs((await makeUser()).email)
      const res = await submitSignup(empty, answers(camp))
      expect(res.errors.campId).toBe('This camp is full.')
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

  it('checks the spot and the child again while holding the lock', async () => {
    const payload = await testPayload()
    const { parent, camper } = await makeFamily(camp, { status: 'cancelled' })
    await signInAs(parent.email)
    const send = () => submitSignup(empty, answers(camp, { camper: String(camper.id), firstName: '', lastName: '', dateOfBirth: '' })).catch((e: { redirectTo?: string }) => e.redirectTo ?? e)
    // The same child sent twice at once (two tabs): one ticket.
    const results = await Promise.all([send(), send()])
    expect(results.filter((r) => typeof r === 'string')).toHaveLength(1)
    expect(results.find((r) => typeof r !== 'string')).toMatchObject({ errors: { camper: 'This child is already signed up for this camp.' } })
    const regs = await payload.count({ collection: 'registrations', where: { camper: { equals: camper.id }, status: { not_equals: 'cancelled' } }, overrideAccess: true })
    expect(regs.totalDocs).toBe(1)
  })

  it('saves nothing when a step fails', async () => {
    const payload = await testPayload()
    const { parent } = await makeFamily(camp)
    await expect(
      withCampLock(payload, camp.id, async (req) => {
        await payload.update({ collection: 'users', id: parent.id, data: { name: 'Half Saved' }, overrideAccess: true, req })
        throw new Error('stop')
      }),
    ).rejects.toThrow('stop')
    expect((await payload.findByID({ collection: 'users', id: parent.id, overrideAccess: true })).name).toBe('Robin Tester')
  })

  it('refuses a saved child mixed with a new child’s details, and leaves the saved child alone', async () => {
    const payload = await testPayload()
    const { parent, camper } = await makeFamily(camp)
    const other = await seededCamp('Theme 2')
    await signInAs(parent.email)
    const res = await submitSignup(empty, answers(other, { camper: String(camper.id), allergies: 'None' }))
    expect(res.errors.camper).toMatch(/Choose who this sign-up is for/)
    expect((await payload.findByID({ collection: 'campers', id: camper.id, overrideAccess: true })).allergies ?? '').toBe('')
  })

  it('refuses a camp that has started, even while the season is open', async () => {
    const payload = await testPayload()
    const day = 24 * 60 * 60 * 1000
    await payload.update({ collection: 'camps', id: camp.id, data: { startDate: new Date(Date.now() - 2 * day).toISOString(), endDate: new Date(Date.now() + 2 * day).toISOString() }, overrideAccess: true })
    try {
      await signInAs((await makeUser()).email)
      expect((await submitSignup(empty, answers(camp))).errors.campId).toMatch(/already started/)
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
