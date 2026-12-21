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

    await page.getByLabel(/Theme 1/).check()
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
    await page.getByLabel(/Theme 1/).check()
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

    // A second child, with one answer missed: the form keeps "a new child", so the first child
    // isn't signed up (or their allergies overwritten) by mistake.
    await page.goto('http://localhost:3000/en/sign-up')
    await page.getByLabel(/Theme 2/).check()
    await page.locator('#camper').selectOption({ label: 'A new child' })
    await page.fill('#firstName', 'Leo')
    await page.fill('#lastName', 'Chen')
    await page.fill('#dateOfBirth', '2018-03-02')
    await page.fill('#allergies', 'Bee stings')
    await page.fill('#emergencyName', 'Wei Chen')
    await page.fill('#emergencyPhone', '604-555-0456')
    await page.getByRole('group', { name: /photograph Leo/ }).getByLabel('Yes').check()
    await page.getByRole('group', { name: /film Leo/ }).getByLabel('No').check()
    await page.getByLabel(/I am this child’s parent or legal guardian/).check()
    await page.getByRole('button', { name: 'Submit sign-up' }).click()
    await expect(page.locator('#waiverName-error')).toBeVisible()
    await expect(page.locator('#camper')).toHaveValue('new')
    await expect(page.locator('#firstName')).toHaveValue('Leo')
    await expect(page.getByLabel(/Theme 2/)).toBeChecked()
    await page.fill('#waiverName', 'Grace Chen')
    await page.getByRole('button', { name: 'Submit sign-up' }).click()
    await expect(page.locator('.ticket-title')).toHaveText('Leo Chen')
    const kids = (await (await page.request.get('http://localhost:3000/api/campers?sort=firstName')).json()).docs
    expect(kids.map((k: { firstName: string; allergies: string }) => [k.firstName, k.allergies])).toEqual([['Leo', 'Bee stings'], ['Mia', 'None']])
  })
})
