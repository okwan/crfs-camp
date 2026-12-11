import { test, expect } from '@playwright/test'

test.describe('Friendly pages', () => {
  test('a missing page says so, in the right language, with a way home', async ({ page }) => {
    await page.goto('http://localhost:3000/en/no-such-page')
    await expect(page.getByRole('heading', { name: "We can't find that page" })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/en')
    await page.goto('http://localhost:3000/zh/star/no-such-page')
    await expect(page.getByRole('heading', { name: '找不到这一页' })).toBeVisible()
  })

  test('the app has an icon and a manifest', async ({ request }) => {
    expect((await request.get('http://localhost:3000/favicon.ico')).ok()).toBe(true)
    const manifest = await (await request.get('http://localhost:3000/manifest.webmanifest')).json()
    expect(manifest.short_name).toBe('CRFS Camps')
  })

  test('pages have their own titles and a link preview image', async ({ page, request }) => {
    await page.goto('http://localhost:3000/en/sign-in')
    await expect(page).toHaveTitle(/^Sign in/)
    await page.goto('http://localhost:3000/zh/sign-in')
    await expect(page).toHaveTitle(/^登录/)
    const og = await page.locator('meta[property="og:image"]').getAttribute('content')
    expect(og).toContain('opengraph-image')
    const res = await request.get(new URL(og!).pathname.replace(/^/, 'http://localhost:3000'))
    expect(res.headers()['content-type']).toContain('image/png')
  })

  test('keyboard users can skip straight to the page content', async ({ page }) => {
    await page.goto('http://localhost:3000/en/sign-in')
    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', { name: 'Skip to main content' })
    await expect(skip).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('main#main')).toBeFocused()
  })
})
