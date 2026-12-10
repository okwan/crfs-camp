import { test, expect } from '@playwright/test'

test.describe('Parent sign-in', () => {
  test('rejects an invalid email', async ({ page }) => {
    await page.goto('http://localhost:3000/en/sign-in')
    await page.fill('#email', 'not-an-email')
    await page.click('button[type=submit]')
    await expect(page.locator('.form-error')).toContainText('Enter an email address')
  })

  test('signs in with an email link, then signs out', async ({ page }) => {
    const email = `parent-${Date.now()}@example.test`
    await page.goto('http://localhost:3000/en/sign-in')
    await page.fill('#email', email)
    await page.click('button[type=submit]')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Check your email')

    // In local dev the link is shown on screen instead of being emailed.
    const link = await page.locator('.dev-note a').getAttribute('href')
    await page.goto(link!)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page).toHaveURL(/\/en\/account$/)
    await expect(page.getByText(`You’re signed in as ${email}.`)).toBeVisible()

    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page).toHaveURL(/\/en$/)

    // The link only works once.
    await page.goto(link!)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page).toHaveURL(/error=link/)
  })
})
