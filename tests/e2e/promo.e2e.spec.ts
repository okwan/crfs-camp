import { test, expect } from '@playwright/test'

import { youtubeId } from '../../src/promo/youtube'

test.describe('Start-up screen and promo pages', () => {
  test('the intro plays once and can be skipped', async ({ page }) => {
    await page.goto('http://localhost:3000/en')
    const intro = page.locator('.intro-screen')
    await expect(intro).toBeVisible()
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: 'Skip intro' }).click()
    await expect(intro).toHaveCount(0)
    await page.reload()
    await expect(intro).toBeHidden() // once per visit
  })

  test('the intro is skipped for reduced motion', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    await page.goto('http://localhost:3000/en')
    await expect(page.locator('.intro-screen')).toBeHidden()
    await ctx.close()
  })

  test('donate, contact and watch pages load in both languages', async ({ page }) => {
    await page.goto('http://localhost:3000/en/donate')
    await expect(page.getByRole('heading', { level: 1, name: 'Help a child take the stage' })).toBeVisible()
    await page.goto('http://localhost:3000/zh/contact')
    await expect(page.getByRole('link', { name: /604-339-5901/ })).toHaveAttribute('href', 'tel:6043395901')
    await page.goto('http://localhost:3000/en/watch')
    await expect(page.getByRole('heading', { name: 'Meet the performance team' })).toBeVisible()
  })

  test('reads YouTube links', () => {
    expect(youtubeId('https://youtu.be/abcdefghijk')).toBe('abcdefghijk')
    expect(youtubeId('https://www.youtube.com/watch?v=abcdefghijk&t=3')).toBe('abcdefghijk')
    expect(youtubeId('https://youtube.com/shorts/abcdefghijk')).toBe('abcdefghijk')
    expect(youtubeId('https://example.com/watch?v=abcdefghijk')).toBeNull()
  })
})
