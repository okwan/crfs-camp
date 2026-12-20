import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { attendanceSheet, campDates, campsForStaff, getRoster, pickDate, signInLog, todayLocal } from '@/attendance/server'
import { absenceEmailDelay, notifyParent, scheduleParentNotice, sendDueParentNotices } from '@/attendance/notifyParent'
import { checkInQr, checkInUrl } from '@/attendance/checkin'
import { markAttendance, savePaperSheet, sendAbsenceSummary } from '@/app/(frontend)/[locale]/attendance/actions'
import { GET as exportCsv } from '@/app/(frontend)/[locale]/attendance/[campId]/export/route'
import { GET as absenceJob } from '@/app/(frontend)/jobs/absence-emails/route'
import { Attendance } from '@/collections/Attendance'
import type { Camp } from '@/payload-types'

import { captureEmails, cleanUp, form, makeFamily, makeUser, seededCamp, settleBackground, signInAs, testPayload } from './helpers'

const DAY = '2027-07-09' // Junior Stars, day 5
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

describe('roll call', () => {
  let camp: Camp
  let emails: Awaited<ReturnType<typeof captureEmails>>
  const env = { ...process.env }
  beforeAll(async () => {
    camp = await seededCamp()
    emails = await captureEmails()
    process.env.VERCEL = '1' // no timers: due emails go out from sendDueParentNotices
  })
  afterAll(async () => {
    process.env = env
    emails.restore()
    await cleanUp()
  })

  const mark = (registrationId: number, status: 'present' | 'late' | 'absent' | null, date = DAY) =>
    markAttendance({ registrationId, date, status })

  it('needs someone signed in who leads the camp', async () => {
    const { reg } = await makeFamily(camp)
    await signInAs(null)
    expect(await mark(reg.id, 'present')).toEqual({ ok: false, error: 'auth' })
    const outsider = await makeUser('leader')
    await signInAs(outsider.email)
    expect(await mark(reg.id, 'present')).toEqual({ ok: false, error: 'auth' })
    await signInAs('parent@crfs.test')
    expect(await mark(reg.id, 'present')).toEqual({ ok: false, error: 'auth' })
  })

  it('refuses bad input: an unknown status, date, child, cancelled sign-up or a day outside camp', async () => {
    const { reg } = await makeFamily(camp)
    const { reg: cancelled } = await makeFamily(camp, { status: 'cancelled' })
    await signInAs('leader@crfs.test')
    expect(await markAttendance({ registrationId: reg.id, date: DAY, status: 'sleeping' as never })).toEqual({ ok: false, error: 'invalid' })
    expect(await mark(reg.id, 'present', '9 July')).toEqual({ ok: false, error: 'invalid' })
    expect(await mark(999999, 'present')).toEqual({ ok: false, error: 'invalid' })
    expect(await mark(cancelled.id, 'present')).toEqual({ ok: false, error: 'invalid' })
    expect(await mark(reg.id, 'present', '2027-07-10')).toEqual({ ok: false, error: 'invalid' })
  })

  it('marks, changes and clears a child, and the roster shows it', async () => {
    const payload = await testPayload()
    const { reg } = await makeFamily(camp)
    await signInAs('leader@crfs.test')
    const first = await mark(reg.id, 'present')
    expect(first).toMatchObject({ ok: true })
    expect((first as { markedAt: string }).markedAt).toBeTruthy()
    expect(await mark(reg.id, 'late')).toMatchObject({ ok: true })
    let roster = await getRoster(payload, camp, DAY)
    const me = () => roster.find((r) => r.registrationId === reg.id)!
    expect(me()).toMatchObject({ name: 'Kit Tester', status: 'late', guardianName: 'Robin Tester', photos: true, video: false })
    expect(me().age).toBe('8')
    expect(await mark(reg.id, null)).toEqual({ ok: true, markedAt: null })
    expect(await mark(reg.id, null)).toEqual({ ok: true, markedAt: null }) // clearing twice is fine
    roster = await getRoster(payload, camp, DAY)
    expect(me().status).toBeNull()
  })

  it('two leaders marking the same child at the same moment both succeed', async () => {
    const payload = await testPayload()
    const { reg } = await makeFamily(camp)
    await signInAs('organizer@crfs.test')
    const results = await Promise.all([mark(reg.id, 'present'), mark(reg.id, 'late'), mark(reg.id, 'present')])
    expect(results.every((r) => r.ok)).toBe(true)
    const marks = await payload.find({ collection: 'attendance', where: { registration: { equals: reg.id } }, overrideAccess: true })
    expect(marks.totalDocs).toBe(1)
    expect(await Promise.all([mark(reg.id, null), mark(reg.id, null)])).toEqual([
      { ok: true, markedAt: null },
      { ok: true, markedAt: null },
    ])
  })

  it('emails the family once when their child stays absent', async () => {
    const payload = await testPayload()
    const { reg, parent } = await makeFamily(camp, { language: 'zh' })
    await signInAs('leader@crfs.test')
    await mark(reg.id, 'absent')
    await settleBackground()
    // Not yet: the leader has 10 minutes (here: the delay in ABSENCE_EMAIL_DELAY_MS) to fix a wrong tap.
    process.env.ABSENCE_EMAIL_DELAY_MS = '600000'
    expect(emails.sent.filter((m) => m.to === parent.email)).toHaveLength(0)
    process.env.ABSENCE_EMAIL_DELAY_MS = '0'
    expect(await sendDueParentNotices(payload)).toBeGreaterThanOrEqual(1)
    const mine = emails.sent.filter((m) => m.to === parent.email)
    expect(mine).toHaveLength(1)
    expect(mine[0].subject).toContain('Kit') // in Chinese, with the child's name
    expect(mine[0].text).toContain('/zh/account')
    // Never twice, however often the job runs.
    await sendDueParentNotices(payload)
    await mark(reg.id, 'absent')
    await settleBackground()
    expect(emails.sent.filter((m) => m.to === parent.email)).toHaveLength(1)
  })

  it('does not email when the mark was fixed, the camp turned it off, or the sign-up was cancelled', async () => {
    const payload = await testPayload()
    process.env.ABSENCE_EMAIL_DELAY_MS = '600000'
    const { reg, parent } = await makeFamily(camp)
    await signInAs('leader@crfs.test')
    await mark(reg.id, 'absent')
    await mark(reg.id, 'present') // a wrong tap, fixed
    const m = (await payload.find({ collection: 'attendance', where: { registration: { equals: reg.id } }, overrideAccess: true })).docs[0]
    expect(await notifyParent(payload, m.id)).toBe(false)
    expect(await notifyParent(payload, 999999)).toBe(false)

    await mark(reg.id, 'absent')
    await payload.update({ collection: 'camps', id: camp.id, data: { emailParentsWhenAbsent: false }, overrideAccess: true })
    expect(await notifyParent(payload, m.id)).toBe(false)
    await payload.update({ collection: 'camps', id: camp.id, data: { emailParentsWhenAbsent: true }, overrideAccess: true })

    await payload.update({ collection: 'registrations', id: reg.id, data: { status: 'cancelled' }, overrideAccess: true })
    expect(await notifyParent(payload, m.id)).toBe(false)
    expect(emails.sent.filter((e) => e.to === parent.email)).toHaveLength(0)
  })

  it('sends one email even when several runs start at once', async () => {
    const payload = await testPayload()
    const { reg, parent } = await makeFamily(camp)
    await signInAs('leader@crfs.test')
    process.env.ABSENCE_EMAIL_DELAY_MS = '600000'
    await mark(reg.id, 'absent')
    await settleBackground()
    const m = (await payload.find({ collection: 'attendance', where: { registration: { equals: reg.id } }, overrideAccess: true })).docs[0]
    const results = await Promise.all([1, 2, 3, 4].map(() => notifyParent(payload, m.id)))
    expect(results.filter(Boolean)).toHaveLength(1)
    expect(emails.sent.filter((e) => e.to === parent.email)).toHaveLength(1)
  })

  it('lets a later tap try again when the email fails', async () => {
    const payload = await testPayload()
    const { reg } = await makeFamily(camp)
    await signInAs('leader@crfs.test')
    await mark(reg.id, 'absent')
    const m = (await payload.find({ collection: 'attendance', where: { registration: { equals: reg.id } }, overrideAccess: true })).docs[0]
    emails.restore()
    const original = payload.sendEmail
    payload.sendEmail = async () => {
      throw new Error('mail down')
    }
    await expect(notifyParent(payload, m.id)).rejects.toThrow('mail down')
    // The job logs it and carries on.
    process.env.ABSENCE_EMAIL_DELAY_MS = '0'
    expect(await sendDueParentNotices(payload)).toBe(0)
    payload.sendEmail = original
    emails = await captureEmails()
    const again = await payload.findByID({ collection: 'attendance', id: m.id, overrideAccess: true })
    expect(again.parentNotifiedAt ?? null).toBeNull()
    expect(await notifyParent(payload, m.id)).toBe(true)
  })

  it('on a long-running server, a timer sends it', async () => {
    const payload = await testPayload()
    const { reg, parent } = await makeFamily(camp)
    await signInAs('leader@crfs.test')
    delete process.env.VERCEL
    process.env.ABSENCE_EMAIL_DELAY_MS = '0'
    await mark(reg.id, 'absent')
    await sleep(800)
    expect(emails.sent.filter((e) => e.to === parent.email)).toHaveLength(1)
    // A broken mark id only logs.
    scheduleParentNotice(payload, -1)
    await sleep(200)
    process.env.VERCEL = '1'
  })

  it('waits 10 minutes on the real site and a few seconds in development', () => {
    const env2 = { ...process.env }
    delete process.env.ABSENCE_EMAIL_DELAY_MS
    process.env = { ...process.env, NODE_ENV: 'production' }
    expect(absenceEmailDelay()).toBe(600000)
    process.env = { ...process.env, NODE_ENV: 'development' }
    expect(absenceEmailDelay()).toBe(3000)
    process.env.ABSENCE_EMAIL_DELAY_MS = 'soon'
    expect(absenceEmailDelay()).toBe(3000)
    process.env = env2
  })

  it('emails the leaders a summary of who is absent', async () => {
    const payload = await testPayload()
    const other = await payload.find({ collection: 'camps', where: { name: { equals: 'Teen Performance Lab' } }, depth: 0 })
    const teen = other.docs[0]
    const date = campDates(teen)[0].date
    await signInAs('organizer@crfs.test')
    const send = (data: Record<string, string>) => sendAbsenceSummary(null, form({ locale: 'en', campId: String(teen.id), date, ...data }))
    expect(await send({})).toEqual({ none: true })
    const { reg } = await makeFamily(teen, { dob: '2012-01-01T00:00:00.000Z' })
    await markAttendance({ registrationId: reg.id, date, status: 'absent' })
    const res = await send({ locale: 'zh' })
    expect(res?.sent).toBeGreaterThanOrEqual(1)
    const mail = emails.sent.at(-1)!
    expect(mail.text).toContain('Kit Tester')
    expect(mail.html).toContain(`/zh/attendance/${teen.id}?date=${date}`)

    expect(await send({ date: '2000-01-01' })).toEqual({ error: true })
    expect(await sendAbsenceSummary(null, form({ locale: 'en', date }))).toEqual({ error: true })
    await signInAs(null)
    expect(await send({})).toEqual({ error: true })

    await signInAs('organizer@crfs.test')
    emails.restore()
    const original = payload.sendEmail
    payload.sendEmail = async () => {
      throw new Error('mail down')
    }
    expect(await send({})).toEqual({ error: true })
    payload.sendEmail = original
    emails = await captureEmails()
  })

  it('lists the camps each person can take attendance for', async () => {
    const payload = await testPayload()
    const organizer = (await payload.find({ collection: 'users', where: { email: { equals: 'organizer@crfs.test' } } })).docs[0]
    const leader = (await payload.find({ collection: 'users', where: { email: { equals: 'leader@crfs.test' } } })).docs[0]
    const parent = (await payload.find({ collection: 'users', where: { email: { equals: 'parent@crfs.test' } } })).docs[0]
    expect((await campsForStaff(payload, organizer, 'en')).length).toBeGreaterThanOrEqual(3)
    expect((await campsForStaff(payload, leader, 'zh')).some((c) => c.id === camp.id)).toBe(true)
    expect(await campsForStaff(payload, parent, 'en')).toEqual([])
  })

  it('downloads the whole camp as a spreadsheet for staff only', async () => {
    const payload = await testPayload()
    const { reg } = await makeFamily(camp)
    await signInAs('leader@crfs.test')
    await markAttendance({ registrationId: reg.id, date: '2027-07-05', status: 'present' })
    await payload.update({
      collection: 'attendance',
      where: { registration: { equals: reg.id } },
      data: { note: 'Left early' },
      overrideAccess: true,
    })
    const sheet = await attendanceSheet(payload, camp)
    expect(sheet[0]).toContain('Day 1 (2027-07-05)')
    const row = sheet.find((r) => r[0] === 'Kit Tester' && r.includes('Day 1: Left early'))!
    expect(row[4]).toBe('Present')

    const get = (id: number | string) => exportCsv(new Request('http://x'), { params: Promise.resolve({ locale: 'en', campId: String(id) }) })
    const res = await get(camp.id)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-disposition')).toBe('attachment; filename="attendance-junior-stars.csv"')
    expect(await res.text()).toContain('Kit Tester')
    expect((await get(999999)).status).toBe(404)
    await signInAs('parent@crfs.test')
    expect((await get(camp.id)).status).toBe(404)
    await signInAs(null)
    expect((await get(camp.id)).status).toBe(401)
  })

  it('the scheduled job needs its secret', async () => {
    process.env.CRON_SECRET = 'shh'
    const call = (auth?: string) => absenceJob(new Request('http://x/jobs/absence-emails', { headers: auth ? { authorization: auth } : {} }))
    expect((await call()).status).toBe(404)
    expect((await call('Bearer wrong')).status).toBe(404)
    const ok = await call('Bearer shh')
    expect(ok.status).toBe(200)
    expect(await ok.json()).toHaveProperty('sent')
    delete process.env.CRON_SECRET
    expect((await call('Bearer shh')).status).toBe(404)
  })

  it('tickets carry a QR code that opens check-in', async () => {
    expect(checkInUrl('zh', 'CRFS-ABC234')).toMatch(/\/zh\/check-in\/CRFS-ABC234$/)
    expect(await checkInQr('en', 'CRFS-ABC234')).toMatch(/^<svg/)
  })

  it('only staff can read marks in the CMS, and dates must be YYYY-MM-DD', () => {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const read = Attendance.access!.read as any
    expect(read({ req: { user: null } })).toBe(false)
    expect(read({ req: { user: { id: 1, role: 'organizer' } } })).toBe(true)
    expect(read({ req: { user: { id: 2, role: 'leader' } } })).toEqual({ 'camp.leaders': { contains: 2 } })
    expect(read({ req: { user: { id: 3, role: 'parent' } } })).toBe(false)
    const date = (Attendance.fields[0] as any).fields[0]
    expect(date.validate('2027-07-05')).toBe(true)
    expect(date.validate('July 5')).toMatch(/YYYY/)
    expect(todayLocal()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  describe('paper sign-in sheet', () => {
    const row = (registrationId: number, r: Partial<Record<'dropOffTime' | 'dropOffBy' | 'pickUpTime' | 'pickUpBy', string>> = {}) => ({
      registrationId,
      dropOffTime: '',
      dropOffBy: '',
      pickUpTime: '',
      pickUpBy: '',
      ...r,
    })

    it('needs a leader of the camp and good input', async () => {
      const { reg } = await makeFamily(camp)
      const save = (input: Parameters<typeof savePaperSheet>[0]) => savePaperSheet(input)
      await signInAs(null)
      expect(await save({ campId: camp.id, date: DAY, rows: [] })).toEqual({ ok: false, error: 'auth' })
      await signInAs('parent@crfs.test')
      expect(await save({ campId: camp.id, date: DAY, rows: [] })).toEqual({ ok: false, error: 'auth' })
      await signInAs('leader@crfs.test')
      expect(await save({ campId: camp.id, date: '9 July', rows: [] })).toEqual({ ok: false, error: 'invalid' })
      expect(await save({ campId: camp.id, date: '2027-07-10', rows: [] })).toEqual({ ok: false, error: 'invalid' })
      expect(await save({ campId: 999999, date: DAY, rows: [] })).toEqual({ ok: false, error: 'invalid' })
      expect(await save({ campId: camp.id, date: DAY, rows: [row(reg.id, { dropOffTime: '9am' })] })).toEqual({ ok: false, error: 'invalid' })
      expect(await save({ campId: camp.id, date: DAY, rows: [row(reg.id, { pickUpBy: 'x'.repeat(81) })] })).toEqual({ ok: false, error: 'invalid' })
      expect(await save({ campId: camp.id, date: DAY, rows: 'nope' as never })).toEqual({ ok: false, error: 'invalid' })
    })

    it('saves times and names, marks the child here, and skips what did not change', async () => {
      const payload = await testPayload()
      const { reg } = await makeFamily(camp)
      const { reg: absent } = await makeFamily(camp)
      const { reg: late } = await makeFamily(camp)
      const { reg: blank } = await makeFamily(camp)
      await signInAs('leader@crfs.test')
      await mark(absent.id, 'absent')
      await mark(late.id, 'late')

      const first = await savePaperSheet({
        campId: camp.id,
        date: DAY,
        rows: [
          row(reg.id, { dropOffTime: '09:05', dropOffBy: 'Robin Tester' }),
          row(absent.id, { dropOffTime: '09:40', dropOffBy: 'Robin Tester', pickUpTime: '13:00', pickUpBy: 'Sam Tester' }),
          row(late.id, { dropOffTime: '09:20', dropOffBy: 'Robin Tester' }),
          row(blank.id),
          row(999999, { dropOffTime: '09:00' }), // not in this camp: ignored
        ],
      })
      expect(first).toEqual({ ok: true, changed: 3 })
      const roster = await getRoster(payload, camp, DAY)
      const get = (id: number) => roster.find((r) => r.registrationId === id)!
      expect(get(reg.id)).toMatchObject({ status: 'present', dropOffTime: '09:05', dropOffBy: 'Robin Tester', pickUpTime: '' })
      expect(get(absent.id)).toMatchObject({ status: 'present', pickUpTime: '13:00', pickUpBy: 'Sam Tester' })
      expect(get(late.id)).toMatchObject({ status: 'late', dropOffTime: '09:20' })
      expect(get(blank.id).status).toBeNull()

      // The same sheet again changes nothing; adding the pick-up changes one child.
      expect(
        await savePaperSheet({ campId: camp.id, date: DAY, rows: [row(reg.id, { dropOffTime: '09:05', dropOffBy: 'Robin Tester' })] }),
      ).toEqual({ ok: true, changed: 0 })
      expect(
        await savePaperSheet({
          campId: camp.id,
          date: DAY,
          rows: [row(reg.id, { dropOffTime: '09:05', dropOffBy: 'Robin Tester', pickUpTime: '12:55', pickUpBy: 'Robin Tester' })],
        }),
      ).toEqual({ ok: true, changed: 1 })
      // Clearing the paper keeps the roll-call mark.
      expect(await savePaperSheet({ campId: camp.id, date: DAY, rows: [row(late.id)] })).toEqual({ ok: true, changed: 1 })
      expect((await getRoster(payload, camp, DAY)).find((r) => r.registrationId === late.id)).toMatchObject({ status: 'late', dropOffTime: '' })

      const log = await signInLog(payload, camp)
      expect(log[0]).toEqual(['Date', 'Day', 'Camper', 'Roll call', 'Drop-off time', 'Signed in by', 'Pick-up time', 'Signed out by', 'Note'])
      expect(log).toContainEqual([DAY, 5, 'Kit Tester', 'Present', '09:05', 'Robin Tester', '12:55', 'Robin Tester', ''])

      const res = await exportCsv(new Request('http://x?kind=sign-ins'), { params: Promise.resolve({ locale: 'en', campId: String(camp.id) }) })
      expect(res.headers.get('content-disposition')).toBe('attachment; filename="sign-ins-junior-stars.csv"')
      expect(await res.text()).toContain('09:40,Robin Tester,13:00,Sam Tester')
    })

    it('opens on the day asked for, else today, else the first day', () => {
      const dates = [{ date: '2027-07-05' }, { date: '2027-07-06' }]
      expect(pickDate(dates, '2027-07-06', '2027-07-05')).toBe('2027-07-06')
      expect(pickDate(dates, 'all', '2027-07-06')).toBe('2027-07-06')
      expect(pickDate(dates, undefined, '2026-01-01')).toBe('2027-07-05')
    })

    it('paper times must be HH:MM in the CMS', () => {
      /* eslint-disable @typescript-eslint/no-explicit-any */
      const paper = Attendance.fields.find((f) => f.type === 'collapsible') as any
      const time = paper.fields[0].fields[0]
      expect(time.validate('')).toBe(true)
      expect(time.validate('09:05')).toBe(true)
      expect(time.validate('9:05am')).toMatch(/HH:MM/)
    })
  })
})
