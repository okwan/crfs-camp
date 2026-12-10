import { test, expect, type Page } from '@playwright/test'

import { cleanCreatorName, cleanDetail } from '../../src/star/options'

// Needs the sample data from `pnpm seed` (Build-A-Star 2027 open for entries, four approved sample stars).

async function signIn(page: Page, email: string) {
  await page.goto('http://localhost:3000/en/sign-in')
  await page.fill('#email', email)
  await page.click('button[type=submit]')
  const link = await page.locator('.dev-note a').getAttribute('href')
  await page.goto(link!)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/en\/account$/)
}

const next = (page: Page) => page.getByRole('button', { name: 'Next', exact: true }).click()

test.describe('Build-A-Star', () => {
  test('the gallery shows approved stars to everyone', async ({ page }) => {
    await page.goto('http://localhost:3000/en/star')
    await expect(page.locator('.star-section .star-card').first()).toBeVisible()
    await expect(page.getByText('Melody Highnote')).toBeVisible()
  })

  test('a child builds a star and a parent enters it', async ({ page }) => {
    await signIn(page, 'jiwoo.park@crfs.test') // each spec uses its own family
    await page.goto('http://localhost:3000/en/star/build')
    await page.waitForLoadState('networkidle')
    await page.getByLabel('First name or nickname').fill('Hana')
    await next(page)
    await page.getByRole('button', { name: 'Actor' }).click()
    await next(page)
    await next(page)
    await next(page)
    await page.getByRole('button', { name: 'Jazz hands' }).click()
    await next(page)
    await page.getByRole('button', { name: 'Make my star!' }).click()
    await expect(page.locator('.star-name')).not.toBeEmpty()
    await expect(page.getByText('Made by Hana')).toBeVisible()

    const enter = page.getByRole('button', { name: 'Enter my star' })
    await expect(enter).toBeDisabled() // needs the parent's consent
    await page.locator('.enter-box input[type=checkbox]').check()
    await enter.click()
    await expect(page.locator('.entered')).toBeVisible()

    await page.goto('http://localhost:3000/en/star')
    await expect(page.locator('.star-section').first()).toContainText('Waiting for approval')
  })

  test('free text keeps only safe, non-personal words', () => {
    expect(cleanDetail('loves purple, call 604-555-1234 or me@x.com')).not.toMatch(/\d|@/)
    expect(cleanDetail('I hate broccoli')).toBe('')
    expect(cleanDetail('says hello to everyone')).toBe('says hello to everyone')
    expect(cleanCreatorName('Hana Park')).toBe('Hana')
  })
})
