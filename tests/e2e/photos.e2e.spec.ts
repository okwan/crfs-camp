import { test, expect, type Page } from '@playwright/test'

// Needs the sample data from `pnpm seed` (six sample photos in Junior Stars).

async function signIn(page: Page, email: string) {
  await page.goto('http://localhost:3000/en/sign-in')
  await page.fill('#email', email)
  await page.click('button[type=submit]')
  const link = await page.locator('.dev-note a').getAttribute('href')
  await page.goto(link!)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/en\/account$/)
}

test.describe('Photo album', () => {
  test('a family sees their camp’s album and opens a photo', async ({ page }) => {
    await signIn(page, 'grace.lee@crfs.test') // each spec uses its own family: sign-in links replace each other
    await page.getByRole('link', { name: 'Camp photos' }).click()
    await expect(page).toHaveURL(/\/en\/photos$/)
    await page.getByRole('link', { name: /Junior Stars/ }).click()
    await expect(page).toHaveURL(/\/en\/photos\/\d+$/)
    await expect(page.locator('.uploader')).toHaveCount(0) // families can't upload
    await expect(page.locator('.photo-grid li').first()).toBeVisible()
    const count = await page.locator('.photo-grid li').count()
    expect(count).toBeGreaterThanOrEqual(5)
    await page.waitForLoadState('networkidle') // the viewer needs the page's scripts
    await page.locator('.photo-grid button').first().click()
    await expect(page.locator('dialog.lightbox')).toBeVisible()
    await expect(page.locator('.lightbox-count')).toContainText(`of ${count}`)
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(page.locator('dialog.lightbox')).toBeHidden()
  })

  test('photo files are private', async ({ request }) => {
    const res = await request.get('http://localhost:3000/api/photos/file/sample-1.jpg')
    expect(res.status()).toBe(403)
  })

  test('leaders see who has no photo consent before uploading', async ({ page }) => {
    await signIn(page, 'leader@crfs.test')
    await page.goto('http://localhost:3000/en/photos')
    await page.getByRole('link', { name: /Junior Stars/ }).click()
    await expect(page.locator('.no-consent')).toContainText('Noah Santos')
  })
})
