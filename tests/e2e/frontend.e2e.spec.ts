import { test, expect } from '@playwright/test'

test.describe('Frontend', () => {
  test('redirects to English home page', async ({ page }) => {
    await page.goto('http://localhost:3000')

    await expect(page).toHaveURL(/\/en$/)
    await expect(page).toHaveTitle(/CRFS Summer Camps/)
    await expect(page.locator('h1').first()).toContainText('is showtime.')
  })

  test('shows the Chinese home page', async ({ page }) => {
    await page.goto('http://localhost:3000/zh')

    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans')
    await expect(page.locator('h1').first()).toContainText('轮到你上台')
  })
})
