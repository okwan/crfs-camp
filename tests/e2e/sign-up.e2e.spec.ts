import { test, expect, type Page } from '@playwright/test'

// Needs the sample data from `pnpm seed` (published 2027 season with sign-up open).

async function signInAsNewParent(page: Page) {
  const email = `family-${Date.now()}@example.test`
  await page.goto('http://localhost:3000/en/sign-in')
  await page.fill('#email', email)
  await page.click('button[type=submit]')
  const link = await page.locator('.dev-note a').getAttribute('href')
  await page.goto(link!)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/en\/account$/)
  return email
}

test.describe('Camp sign-up', () => {
  test('shows what is missing', async ({ page }) => {
    await signInAsNewParent(page)
    await page.goto('http://localhost:3000/en/sign-up')
    await page.getByRole('button', { name: 'Submit sign-up' }).click()
    await expect(page.locator('.form-error')).toContainText('Check the highlighted answers')
    await expect(page.locator('#campId-error, .field-error').first()).toBeVisible()
  })

  test('signs up a new child and shows the ticket', async ({ page }) => {
    await signInAsNewParent(page)
    await page.goto('http://localhost:3000/en/sign-up')

    await page.getByLabel(/Junior Stars/).check()
    await page.fill('#firstName', 'Mia')
    await page.fill('#lastName', 'Chen')
    await page.fill('#dateOfBirth', '2019-03-02')
    await page.fill('#allergies', 'None')
    await page.fill('#guardianName', 'Grace Chen')
    await page.fill('#guardianPhone', '604-555-0123')
    await page.fill('#emergencyName', 'Wei Chen')
    await page.fill('#emergencyPhone', '604-555-0456')
    await page.getByRole('group', { name: 'May we photograph Mia?' }).getByLabel('Yes').check()
    await page.getByRole('group', { name: 'May we film Mia?' }).getByLabel('No').check()
    await page.getByLabel(/I am this child’s parent or legal guardian/).check()
    await page.fill('#waiverName', 'Grace Chen')
    await page.getByRole('button', { name: 'Submit sign-up' }).click()

    await expect(page).toHaveURL(/\/en\/tickets\/CRFS-[A-Z0-9]{6}\?new=1$/)
    await expect(page.locator('.ticket-title')).toHaveText('Mia Chen')
    await expect(page.locator('.ticket-status')).toHaveText('Awaiting payment')
    await expect(page.getByText('payments@example.test')).toBeVisible()

    // The same child can't be signed up twice for the same camp.
    await page.goto('http://localhost:3000/en/sign-up')
    await page.getByLabel(/Junior Stars/).check()
    await page.fill('#guardianPhone', '604-555-0123')
    await page.fill('#emergencyName', 'Wei Chen')
    await page.fill('#emergencyPhone', '604-555-0456')
    await page.getByRole('group', { name: /photograph/ }).getByLabel('Yes').check()
    await page.getByRole('group', { name: /film/ }).getByLabel('Yes').check()
    await page.getByLabel(/I am this child’s parent or legal guardian/).check()
    await page.fill('#waiverName', 'Grace Chen')
    await page.getByRole('button', { name: 'Submit sign-up' }).click()
    await expect(page.locator('#camper-error')).toContainText('already signed up')

    await page.goto('http://localhost:3000/en/account')
    await expect(page.locator('.mini-ticket')).toHaveCount(1)
  })
})
