import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { submitSignup, type SignupState } from '@/app/(frontend)/[locale]/sign-up/actions'
import { cancelRegistration } from '@/app/(frontend)/[locale]/tickets/[code]/actions'
import type { Camp } from '@/payload-types'
import { sendPaidEmail, sendTicketEmail } from '@/signup/emails'
import { campsWithSpots, getPublishedSeason } from '@/signup/server'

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
    const musical = await seededCamp('Musical Theatre')
    await signInAs(parent.email)
    const to = await redirectOf(() =>
      submitSignup(empty, answers(musical, { locale: 'zh', camper: String(camper.id), firstName: '', lastName: '', dateOfBirth: '' })),
    )
    expect(to).toMatch(/^\/zh\/tickets\/CRFS-/)
    expect(emails.sent.at(-1)!.subject).toMatch(/[一-鿿]/)
    // Too young for this camp: the error lands on the child picker.
    const teen = await seededCamp('Teen Performance Lab')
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
    expect(done.paidAt ?? null).toBeNull()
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
    const base = { to: 'x@example.test', code: 'CRFS-ABCDEF', camperName: 'Kit', campName: 'Junior Stars', startDate: camp.startDate, endDate: camp.endDate }
    await sendTicketEmail(payload, { ...base, locale: 'en', fee: 150, paymentEmail: 'pay@example.test' })
    expect(emails.sent.at(-1)!.text).toContain('pay@example.test')
    await sendTicketEmail(payload, { ...base, locale: 'zh', fee: null, paymentEmail: null })
    expect(emails.sent.at(-1)!.text).not.toContain('pay@example.test')
    await sendPaidEmail(payload, { ...base, locale: 'en' })
    expect(emails.sent.at(-1)!.html).toContain('/en/tickets/CRFS-ABCDEF')
  })
})
