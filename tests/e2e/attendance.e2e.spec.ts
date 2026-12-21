import { test, expect, type Page } from '@playwright/test'

import { csvCell } from '../../src/attendance/csv'

// Needs the sample data from `pnpm seed` (Theme 1 has five sample campers, led by leader@crfs.test).

async function signIn(page: Page, email: string) {
  await page.goto('http://localhost:3000/en/sign-in')
  await page.fill('#email', email)
  await page.click('button[type=submit]')
  const link = await page.locator('.dev-note a').getAttribute('href')
  await page.goto(link!)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/en\/account$/)
}

test.describe('Attendance', () => {
  // One at a time: two of these tests sign in the same leader.
  test.describe.configure({ mode: 'serial' })
  test('a leader takes attendance and it is saved', async ({ page }) => {
    await signIn(page, 'leader@crfs.test')
    await page.getByRole('link', { name: 'Take attendance' }).click()
    await page.getByRole('link', { name: /Theme 1/ }).click()
    // Day 3, so this test doesn't touch marks other tests or people use.
    await page.getByRole('link', { name: /Day 3/ }).click()
    await expect(page).toHaveURL(/date=2027-07-07/)

    const row = page.locator('.camper-row', { hasText: 'Ethan Lee' })
    const here = row.getByRole('button', { name: 'Here' })
    if ((await here.getAttribute('aria-pressed')) === 'true') {
      await here.click() // clear a mark left by an earlier run
      await expect(page.locator('.rollcall-sync')).toHaveText('All marks saved')
    }
    await here.click()
    await expect(here).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.rollcall-sync')).toHaveText('All marks saved')

    await page.reload()
    await expect(
      page.locator('.camper-row', { hasText: 'Ethan Lee' }).getByRole('button', { name: 'Here' }),
    ).toHaveAttribute('aria-pressed', 'true')

    // The whole camp downloads as a spreadsheet.
    const href = await page.getByRole('link', { name: /Download the whole camp/ }).getAttribute('href')
    const res = await page.request.get(`http://localhost:3000${href}`)
    expect(res.status()).toBe(200)
    expect(res.headers()['content-type']).toContain('text/csv')
    const csv = await res.text()
    expect(csv).toContain('Day 3 (2027-07-07)')
    const ethan = csv.split('\r\n').find((l) => l.startsWith('Ethan Lee'))!
    expect(ethan.split(',')).toContain('Present')
  })

  test('parents are emailed once when their child stays marked absent', async ({ page }) => {
    // By password. This file runs in order, so it can't race the email link of the test above.
    const login = await page.request.post('http://localhost:3000/api/users/login', {
      data: { email: 'leader@crfs.test', password: 'camp2027!' },
    })
    expect(login.ok()).toBe(true)
    await page.goto('http://localhost:3000/en/attendance')
    await page.getByRole('link', { name: /Theme 1/ }).click()
    await page.getByRole('link', { name: /Day 4/ }).click()
    await expect(page).toHaveURL(/date=2027-07-08/)
    const sync = page.locator('.rollcall-sync')

    const markFor = async (name: string) => {
      const res = await page.request.get(
        'http://localhost:3000/api/attendance?depth=1&limit=50&where[date][equals]=2027-07-08',
      )
      const docs = (await res.json()).docs as { camper: { firstName: string }; parentNotifiedAt?: string }[]
      return docs.find((d) => d.camper.firstName === name)
    }
    const clear = async (row: ReturnType<typeof page.locator>) => {
      for (const label of ['Here', 'Late', 'Absent']) {
        const b = row.getByRole('button', { name: label, exact: true })
        if ((await b.getAttribute('aria-pressed')) === 'true') {
          await b.click()
          await expect(sync).toHaveText('All marks saved')
        }
      }
    }

    const noah = page.locator('.camper-row', { hasText: 'Noah Santos' })
    const lily = page.locator('.camper-row', { hasText: 'Lily Zhang' })
    await clear(noah)
    await clear(lily)

    // Noah stays absent, so his family hears about it.
    await noah.getByRole('button', { name: 'Absent', exact: true }).click()
    await expect(sync).toHaveText('All marks saved')
    // Lily was a wrong tap, fixed straight away, so no email.
    await lily.getByRole('button', { name: 'Absent', exact: true }).click()
    await expect(sync).toHaveText('All marks saved')
    await lily.getByRole('button', { name: 'Here', exact: true }).click()
    await expect(sync).toHaveText('All marks saved')

    await expect.poll(async () => !!(await markFor('Noah'))?.parentNotifiedAt, { timeout: 15_000 }).toBe(true)
    expect((await markFor('Lily'))?.parentNotifiedAt ?? null).toBeNull()
  })

  test('marks tapped after being signed out are kept, and saved after signing in again', async ({ page, context }) => {
    const login = () => page.request.post('http://localhost:3000/api/users/login', { data: { email: 'leader@crfs.test', password: 'camp2027!' } })
    expect((await login()).ok()).toBe(true)
    await page.goto('http://localhost:3000/en/attendance')
    await page.getByRole('link', { name: /Theme 1/ }).click()
    // Day 5, which no other test uses.
    await page.getByRole('link', { name: /Day 5/ }).click()
    await expect(page).toHaveURL(/date=2027-07-09/)
    const sync = page.locator('.rollcall-sync')
    const late = page.locator('.camper-row', { hasText: 'Hana Park' }).getByRole('button', { name: 'Late' })
    if ((await late.getAttribute('aria-pressed')) === 'true') {
      await late.click()
      await expect(sync).toHaveText('All marks saved')
    }

    await context.clearCookies()
    await late.click()
    await expect(sync).toContainText('Not saved yet (1 waiting)')
    await expect(sync.getByRole('link', { name: 'Sign in' })).toBeVisible()
    await expect(late).toHaveAttribute('aria-pressed', 'true')

    expect((await login()).ok()).toBe(true)
    // Coming back to the tab sends it.
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect(sync).toHaveText('All marks saved')
    await page.reload()
    await expect(late).toHaveAttribute('aria-pressed', 'true')
  })

  test('two leaders marking the same child at once both succeed', async ({ browser }) => {
    // Day 2 and Sam, so no other test's marks are touched.
    const phones = await Promise.all(
      ['leader@crfs.test', 'organizer@crfs.test'].map(async (email) => {
        const ctx = await browser.newContext()
        const page = await ctx.newPage()
        const login = await page.request.post('http://localhost:3000/api/users/login', {
          data: { email, password: 'camp2027!' },
        })
        expect(login.ok()).toBe(true)
        return { ctx, page, errors: [] as string[] }
      }),
    )
    const camps = await phones[0].page.request.get('http://localhost:3000/api/camps?where[name][equals]=Theme%201&depth=0')
    const campId = (await camps.json()).docs[0].id
    for (const p of phones) {
      p.page.on('response', (r) => {
        if (r.status() >= 500) p.errors.push(`${r.status()} ${r.url()}`)
      })
      await p.page.goto(`http://localhost:3000/en/attendance/${campId}?date=2027-07-06`)
      await p.page.waitForLoadState('networkidle')
    }
    const here = (p: (typeof phones)[number]) =>
      p.page.locator('.camper-row', { hasText: 'Sam Parent' }).getByRole('button', { name: 'Here', exact: true })
    if ((await here(phones[0]).getAttribute('aria-pressed')) === 'true') {
      await here(phones[0]).click()
      await expect(phones[0].page.locator('.rollcall-sync')).toHaveText('All marks saved')
      for (const p of phones) await p.page.reload()
    }
    // Both tap Here at the same moment: one creates the mark, the other must not fail.
    await Promise.all(phones.map((p) => here(p).click()))
    for (const p of phones) {
      await expect(p.page.locator('.rollcall-sync')).toHaveText('All marks saved')
      expect(p.errors).toEqual([])
    }
    await phones[0].page.reload()
    await expect(here(phones[0])).toHaveAttribute('aria-pressed', 'true')
    // And both clearing it at once.
    for (const p of phones) await p.page.reload()
    await Promise.all(phones.map((p) => here(p).click()))
    for (const p of phones) {
      await expect(p.page.locator('.rollcall-sync')).toHaveText('All marks saved')
      expect(p.errors).toEqual([])
    }
    for (const p of phones) await p.ctx.close()
  })

  test('a leader prints the paper sheet and enters the signed one', async ({ page }) => {
    const login = await page.request.post('http://localhost:3000/api/users/login', {
      data: { email: 'leader@crfs.test', password: 'camp2027!' },
    })
    expect(login.ok()).toBe(true)
    await page.goto('http://localhost:3000/en/attendance')
    await page.getByRole('link', { name: /Theme 1/ }).click()
    await page.getByRole('link', { name: /Day 4/ }).click()
    await expect(page).toHaveURL(/date=2027-07-08/)
    await expect(page.locator('.paper-panel')).toContainText('doesn’t replace their signatures')

    // The sheet: every camper, bilingual headings, one page per day when asked.
    await page.getByRole('link', { name: 'Print the paper sign-in sheet' }).click()
    await expect(page).toHaveURL(/\/sheet\?date=2027-07-08/)
    await expect(page.locator('.signsheet-page')).toHaveCount(1)
    await expect(page.locator('.signsheet-table')).toContainText('Ethan Lee')
    await expect(page.locator('.signsheet-table')).toContainText('Signature 签名')
    await page.getByRole('link', { name: 'Every day' }).click()
    await expect(page.locator('.signsheet-page')).toHaveCount(5)

    // Copy the signed sheet back in.
    await page.goto('http://localhost:3000/en/attendance')
    await page.getByRole('link', { name: /Theme 1/ }).click()
    await page.getByRole('link', { name: /Day 4/ }).click()
    await expect(page).toHaveURL(/date=2027-07-08/)
    await page.getByRole('link', { name: 'Enter the signed sheet' }).click()
    await expect(page).toHaveURL(/\/paper\?date=2027-07-08/)
    const row = page.locator('.paper-row', { hasText: 'Ethan Lee' })
    const dropOff = row.getByRole('group', { name: 'Drop-off' })
    const pickUp = row.getByRole('group', { name: 'Pick-up' })
    await dropOff.getByLabel('Time').fill('09:07')
    await dropOff.getByLabel('Signed by').fill('Grace Lee')
    await pickUp.getByLabel('Time').fill('13:02')
    await pickUp.getByLabel('Signed by').fill('Grace Lee')
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.locator('.paper-save [role=status]')).toHaveText(/Saved 1 change|Nothing changed/)

    await page.goto('http://localhost:3000/en/attendance')
    await page.getByRole('link', { name: /Theme 1/ }).click()
    await page.getByRole('link', { name: /Day 4/ }).click()
    await expect(page).toHaveURL(/date=2027-07-08/)
    await expect(page.locator('.camper-row', { hasText: 'Ethan Lee' }).locator('.camper-paper')).toHaveText('In 09:07 · Out 13:02')

    const href = await page.getByRole('link', { name: /Download paper sign-in records/ }).getAttribute('href')
    const csv = await (await page.request.get(`http://localhost:3000${href}`)).text()
    expect(csv).toContain('2027-07-08,4,Ethan Lee,Present,09:07,Grace Lee,13:02,Grace Lee')
  })

  test('parents cannot open the roll call', async ({ page }) => {
    await signIn(page, 'wei.zhang@crfs.test') // each spec uses its own family: sign-in links replace each other
    await expect(page.getByRole('link', { name: 'Take attendance' })).toHaveCount(0)
    await page.goto('http://localhost:3000/en/attendance')
    await expect(page.getByText('Only this camp’s leaders and organizers')).toBeVisible()
    const camps = await page.request.get('http://localhost:3000/api/camps?limit=1&depth=0')
    const campId = (await camps.json()).docs[0].id
    const res = await page.request.get(`http://localhost:3000/en/attendance/${campId}/export`)
    expect(res.status()).toBe(404)
  })

  test('spreadsheet cells are quoted and never run as formulas', () => {
    expect(csvCell('Lee, Ethan')).toBe('"Lee, Ethan"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(csvCell(3)).toBe('3')
  })
})
