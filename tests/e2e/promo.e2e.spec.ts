import { test, expect } from '@playwright/test'

import { youtubeId } from '../../src/promo/youtube'

test.describe('Start-up screen and promo pages', () => {
  test('the intro plays once per device and can be skipped', async ({ page, context }) => {
    await page.goto('http://localhost:3000/en')
    const intro = page.locator('.intro-screen')
    await expect(intro).toBeVisible()
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: 'Skip intro' }).click()
    await expect(intro).toHaveCount(0)
    await page.reload()
    await expect(intro).toBeHidden()
    // A new tab on the same device doesn't play it again.
    const tab = await context.newPage()
    await tab.goto('http://localhost:3000/en')
    await expect(tab.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(tab.locator('.intro-screen')).toBeHidden()
  })

  test('the intro leaves by itself', async ({ page }) => {
    await page.goto('http://localhost:3000/en')
    await expect(page.locator('.intro-screen')).toBeVisible()
    await expect(page.locator('.intro-screen')).toHaveCount(0, { timeout: 4000 })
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

  test('donate links to the CRFS donation page with the tax receipt note, not Zeffy', async ({ page }) => {
    await page.goto('http://localhost:3000/en/donate')
    const give = page.locator('.give-main')
    await expect(give.getByText('Tax receipts are issued for donations of $20 or more.')).toBeVisible()
    await expect(give.getByRole('link', { name: 'Donate on the CRFS website' })).toHaveAttribute(
      'href',
      /^https:\/\/crfsrichmond\.ca\//,
    )
    await expect(page.getByText(/zeffy/i)).toHaveCount(0)
    await page.getByRole('link', { name: 'See what you can sponsor' }).click()
    await expect(page).toHaveURL(/\/en\/sponsor$/)
    await page.goto('http://localhost:3000/zh/donate')
    await expect(page.getByText('捐款 $20 或以上可获发退税收据。')).toBeVisible()
  })

  test('the sponsor page shows things to sponsor with photos and the sponsor logos', async ({ page }) => {
    await page.goto('http://localhost:3000/en/sponsor')
    await expect(page.getByRole('heading', { level: 1, name: 'Sponsor camp' })).toBeVisible()
    for (const title of ['Film equipment', 'Team outfits', 'Food']) {
      const card = page.locator('.sponsor-way', { has: page.getByRole('heading', { name: title }) })
      await expect(card.locator('.way-photos img').first()).toBeVisible()
      await expect(card.getByRole('link', { name: `Sponsor ${title}` })).toHaveAttribute('href', /^mailto:camp@crfsrichmond\.ca\?subject=/)
    }
    await expect(page.getByRole('heading', { name: 'Our camp sponsors' })).toBeVisible()
    await expect(page.getByRole('img', { name: 'Sample Bakery' })).toBeVisible()
    await page.goto('http://localhost:3000/zh/sponsor')
    await expect(page.getByRole('heading', { level: 1, name: '赞助营会' })).toBeVisible()
    await expect(page.getByRole('heading', { name: '团队服装' })).toBeVisible()
  })

  test('reads YouTube links', () => {
    expect(youtubeId('https://youtu.be/abcdefghijk')).toBe('abcdefghijk')
    expect(youtubeId('https://www.youtube.com/watch?v=abcdefghijk&t=3')).toBe('abcdefghijk')
    expect(youtubeId('https://youtube.com/shorts/abcdefghijk')).toBe('abcdefghijk')
    expect(youtubeId('https://example.com/watch?v=abcdefghijk')).toBeNull()
  })
})
