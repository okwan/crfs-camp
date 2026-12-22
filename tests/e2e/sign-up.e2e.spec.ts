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

const kidCard = (page: Page, name: string) => page.locator('.kid-form', { hasText: name })

async function fillNewKid(page: Page, key: string, first: string, birthday: string, weeks: RegExp[]) {
  await page.fill(`#${key}-firstName`, first)
  await page.fill(`#${key}-lastName`, 'Chen')
  await page.fill(`#${key}-dateOfBirth`, birthday)
  const weekBoxes = page.getByRole('group', { name: `Which weeks for ${first}?` })
  for (const w of weeks) await weekBoxes.getByLabel(w).check()
  await page.getByRole('group', { name: `May we photograph ${first}?` }).getByLabel('Yes').check()
  await page.getByRole('group', { name: `May we film ${first}?` }).getByLabel('No').check()
}

async function fillContacts(page: Page) {
  await page.fill('#guardianName', 'Grace Chen')
  await page.fill('#guardianPhone', '604-555-0123')
  await page.fill('#emergencyName', 'Wei Chen')
  await page.fill('#emergencyPhone', '604-555-0456')
}

test.describe('Camp sign-up', () => {
  test('goes to the first missed answer', async ({ page }) => {
    await signInAsNewParent(page)
    await page.goto('http://localhost:3000/en/sign-up')
    await page.getByRole('button', { name: 'Submit sign-up' }).click()
    await expect(page.locator('.form-error')).toContainText('Check the highlighted answers')
    await expect(page.locator('#n1-firstName')).toBeFocused()
    // The next time, only the waiver is missing.
    await fillNewKid(page, 'n1', 'Mia', '2019-03-02', [/Theme 1/])
    await fillContacts(page)
    // Answers that are filled in now stop showing as missing.
    await expect(page.locator('#n1-firstName-error, #n1-camps-error, #n1-photos-error, #guardianName-error')).toHaveCount(0)
    await page.fill('#waiverName', 'Grace Chen')
    await page.getByRole('button', { name: 'Submit sign-up' }).click()
    await expect(page.locator('input[name=waiverAgree]')).toBeFocused()
    await expect(page.locator('input[name=waiverAgree]')).toBeInViewport()
    await expect(page.locator('#n1-firstName')).toHaveValue('Mia')
  })

  test('signs up one child, then the whole family on one form with one payment', async ({ page }) => {
    await signInAsNewParent(page)
    await page.goto('http://localhost:3000/en/sign-up')
    await fillNewKid(page, 'n1', 'Mia', '2019-03-02', [/Theme 1/])
    await page.fill('#n1-allergies', 'None')
    await fillContacts(page)
    await page.getByLabel(/I am the parent or legal guardian of Mia,/).check()
    await page.fill('#waiverName', 'Grace Chen')
    await page.getByRole('button', { name: 'Submit sign-up' }).click()

    await expect(page).toHaveURL(/\/en\/tickets\/CRFS-[A-Z0-9]{6}\?new=1$/)
    await expect(page.locator('.ticket-title')).toHaveText('Mia Chen')
    await expect(page.locator('.ticket-status')).toHaveText('Awaiting payment')
    await expect(page.getByText('payments@example.test')).toBeVisible()

    // Mia is on the account now: her week is taken, and the contacts are filled in.
    await page.goto('http://localhost:3000/en/sign-up')
    const mia = kidCard(page, 'Mia Chen')
    await expect(mia.locator('input[name=kid]')).toBeChecked()
    await expect(mia.getByLabel(/Theme 1/)).toBeDisabled()
    await expect(mia.getByLabel(/Theme 1/).locator('..')).toContainText('Already signed up')
    await expect(mia.getByLabel(/Theme 4/)).toBeDisabled() // ages 12-17
    await expect(page.locator('#emergencyName')).toHaveValue('Wei Chen')
    await mia.getByLabel(/Theme 2/).check()
    await mia.getByRole('group', { name: /photograph Mia/ }).getByLabel('Yes').check()
    await mia.getByRole('group', { name: /film Mia/ }).getByLabel('Yes').check()

    await page.getByRole('button', { name: 'Add another child' }).click()
    await fillNewKid(page, 'n2', 'Leo', '2018-03-02', [/Theme 1/, /Theme 2/])
    await page.fill('#n2-allergies', 'Bee stings')
    // One added by mistake can go again.
    await page.getByRole('button', { name: 'Add another child' }).click()
    await page.getByRole('button', { name: 'Remove New child' }).click()
    await expect(page.locator('.signup-total')).toContainText('$450')
    await page.getByLabel(/guardian of Mia and Leo,/).check()

    // One answer missed: everything typed stays, and nobody is signed up yet.
    await page.getByRole('button', { name: 'Submit sign-up' }).click()
    await expect(page.locator('#waiverName')).toBeFocused()
    await expect(page.locator('#n2-allergies')).toHaveValue('Bee stings')
    await expect(kidCard(page, 'Leo').getByLabel(/Theme 2/)).toBeChecked()
    await page.fill('#waiverName', 'Grace Chen')
    await page.getByRole('button', { name: 'Submit sign-up' }).click()

    await expect(page).toHaveURL(/\/en\/payments\/PAY-[A-Z0-9]{6}\?new=1$/)
    const code = page.url().match(/PAY-\w+/)![0]
    await expect(page.locator('.pay')).toContainText('$450')
    await expect(page.locator('.pay')).toContainText(code)
    await expect(page.locator('.mini-ticket')).toHaveCount(3)
    const kids = (await (await page.request.get('http://localhost:3000/api/campers?sort=firstName')).json()).docs
    expect(kids.map((k: { firstName: string; allergies: string }) => [k.firstName, k.allergies])).toEqual([['Leo', 'Bee stings'], ['Mia', 'None']])

    // Each ticket asks for the same one payment; cancelling one lowers it.
    await page.locator('.mini-ticket').first().click()
    await expect(page.locator('.pay')).toContainText(code)
    await page.locator('.cancel summary').click()
    await page.locator('.cancel button').click()
    await expect(page.locator('.ticket-status')).toHaveText('Cancelled')
    await page.goto('http://localhost:3000/en/account')
    await expect(page.locator('.mini-ticket')).toHaveCount(4)
    await expect(page.locator('.order-due')).toContainText('One payment of $300 covers 2 sign-ups.')
  })
})
