import { test, expect, type Page } from '@playwright/test'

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
  })

  test('parents cannot open the roll call', async ({ page }) => {
    await signIn(page, 'wei.zhang@crfs.test') // each spec uses its own family: sign-in links replace each other
    await expect(page.getByRole('link', { name: 'Take attendance' })).toHaveCount(0)
    await page.goto('http://localhost:3000/en/attendance')
    await expect(page.getByText('Only this camp’s leaders and organizers')).toBeVisible()
  })
})
