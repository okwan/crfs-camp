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
  // The last test closes the album for a moment, so these run one at a time.
  test.describe.configure({ mode: 'serial' })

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
    await expect(page.locator('.photo-day-heading').first()).toContainText(/Day \d/)
  })

  test('photo files are private', async ({ request }) => {
    const res = await request.get('http://localhost:3000/api/photos/file/sample-1.jpg')
    expect(res.status()).toBe(403)
  })

  test('leaders see who has no photo consent before uploading', async ({ page }) => {
    // By password: the attendance spec signs the leader in by email link at the same time.
    const login = await page.context().request.post('http://localhost:3000/api/users/login', {
      data: { email: 'leader@crfs.test', password: 'camp2027!' },
    })
    expect(login.ok()).toBeTruthy()
    await page.goto('http://localhost:3000/en/photos')
    await page.getByRole('link', { name: /Junior Stars/ }).click()
    await expect(page.locator('.no-consent')).toContainText('Noah Santos')
  })

  test('families lose access once the album closes', async ({ page, browser }) => {
    // Organizer by password, so this doesn't race other specs' sign-in links.
    const org = await browser.newContext()
    const login = await org.request.post('http://localhost:3000/api/users/login', {
      data: { email: 'organizer@crfs.test', password: 'camp2027!' },
    })
    expect(login.ok()).toBeTruthy()
    const camps = await (await org.request.get('http://localhost:3000/api/camps?where[name][equals]=Junior Stars&depth=0')).json()
    const camp = camps.docs[0]
    const setClose = (albumClosesOn: string | null) =>
      org.request.patch(`http://localhost:3000/api/camps/${camp.id}`, { data: { albumClosesOn } })

    // By password: the first test already emailed Grace a link, and another can't be sent within a minute.
    const family = await page.request.post('http://localhost:3000/api/users/login', {
      data: { email: 'grace.lee@crfs.test', password: 'camp2027!' },
    })
    expect(family.ok()).toBeTruthy()
    try {
      expect((await setClose(new Date(Date.now() - 60_000).toISOString())).ok()).toBeTruthy()
      await page.goto(`http://localhost:3000/en/photos/${camp.id}`)
      await expect(page.locator('.album-closed')).toContainText('This album closed')
      await expect(page.locator('.photo-grid li')).toHaveCount(0)
      const api = await (await page.request.get(`http://localhost:3000/api/photos?where[camp][equals]=${camp.id}`)).json()
      expect(api.totalDocs).toBe(0)
      expect((await page.request.get('http://localhost:3000/api/photos/file/sample-1.jpg')).status()).toBe(403)
    } finally {
      await setClose(camp.albumClosesOn ?? null)
      await org.close()
    }
    await page.reload()
    await expect(page.locator('.photo-grid li').first()).toBeVisible()
  })
})
