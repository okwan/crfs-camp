import { test, expect, type Browser } from '@playwright/test'

// The organizer guide at /admin/guide. Needs the sample data from `pnpm seed`.
// Each role signs in by password so this doesn't race other specs' sign-in links.

const B = 'http://localhost:3000'

async function signedIn(browser: Browser, email: string) {
  const ctx = await browser.newContext()
  const login = await ctx.request.post(`${B}/api/users/login`, { data: { email, password: 'camp2027!' } })
  expect(login.ok()).toBeTruthy()
  return ctx
}

test.describe('Organizer guide', () => {
  test('organizers reach it from the dashboard and see every section with its pictures', async ({ browser }) => {
    const ctx = await signedIn(browser, 'organizer@crfs.test')
    const page = await ctx.newPage()
    await page.goto(`${B}/admin`)
    await page.locator('.crfs-welcome').getByRole('link', { name: 'Organizer guide' }).click()
    await expect(page).toHaveURL(/\/admin\/guide$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/How-To Guide for Organizers/)
    await expect(page.locator('.crfs-guide__toc li')).toHaveCount(9)
    await expect(page.locator('.crfs-guide__body img')).toHaveCount(16)
    const img = await ctx.request.get(`${B}/api/guide-images/admin-camp.webp`)
    expect(img.status()).toBe(200)

    await page.getByRole('link', { name: '中文' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/组织者使用指南/)
    await ctx.close()
  })

  test('leaders can read it too', async ({ browser }) => {
    const ctx = await signedIn(browser, 'leader@crfs.test')
    const page = await ctx.newPage()
    await page.goto(`${B}/admin/guide`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/How-To Guide/)
    await ctx.close()
  })

  test('parents and visitors cannot open it or its pictures', async ({ browser }) => {
    const anon = await browser.newContext()
    const page = await anon.newPage()
    await page.goto(`${B}/admin/guide`)
    await expect(page).toHaveURL(/\/admin\/login/)
    expect((await anon.request.get(`${B}/api/guide-images/admin-camp.webp`)).status()).toBe(404)
    await anon.close()

    const parent = await signedIn(browser, 'parent@crfs.test')
    const p2 = await parent.newPage()
    await p2.goto(`${B}/admin/guide`)
    await expect(p2.locator('.crfs-guide')).toHaveCount(0)
    expect((await parent.request.get(`${B}/api/guide-images/admin-camp.webp`)).status()).toBe(404)
    await parent.close()
  })
})
