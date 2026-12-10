import { test, expect, type Page } from '@playwright/test'

import { csvCell } from '../../src/attendance/csv'

// Needs the sample data from `pnpm seed` (Junior Stars has five sample campers, led by leader@crfs.test).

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
  test('a leader takes attendance and it is saved', async ({ page }) => {
    await signIn(page, 'leader@crfs.test')
    await page.getByRole('link', { name: 'Take attendance' }).click()
    await page.getByRole('link', { name: /Junior Stars/ }).click()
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
