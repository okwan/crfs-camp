import { test, expect } from '@playwright/test'

// Needs the sample data from `pnpm seed` (sample week schedule and two updates).

test.describe('Camp schedule', () => {
  test('shows updates and each camp day by day', async ({ page }) => {
    await page.goto('http://localhost:3000/en/schedule')
    await expect(page.getByRole('heading', { level: 1, name: 'Camp schedule' })).toBeVisible()

    const updates = page.locator('.updates')
    await expect(updates.getByText('What to bring each day')).toBeVisible()
    await expect(updates.locator('.update.is-urgent')).toContainText('park games move indoors')

    const junior = page.locator('.camp-schedule', { has: page.getByRole('heading', { name: 'Junior Stars' }) })
    await expect(junior.locator('.day')).toHaveCount(5)
    await expect(junior.locator('.day').first()).toContainText('Monday, July 5')
    await expect(junior.locator('.day').first()).toContainText('9:00 a.m.')
    await expect(junior.locator('.day').first()).toContainText('Drop-off and name tags')
  })

  test('reads in Chinese', async ({ page }) => {
    await page.goto('http://localhost:3000/zh/schedule')
    await expect(page.getByRole('heading', { level: 1, name: '营会日程' })).toBeVisible()
    await expect(page.getByText('签到、领取名牌').first()).toBeVisible()
    await expect(page.getByText('每天需要带的物品')).toBeVisible()
  })

  test('the ticket shows its camp’s updates and links to the schedule', async ({ page }) => {
    await page.goto('http://localhost:3000/en/sign-in')
    await page.fill('#email', 'parent@crfs.test')
    await page.click('button[type=submit]')
    const link = await page.locator('.dev-note a').getAttribute('href')
    await page.goto(link!)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page).toHaveURL(/\/en\/account$/)

    await page.goto('http://localhost:3000/en/tickets/CRFS-SAMPLE')
    const box = page.locator('.ticket-updates')
    await expect(box.getByText('park games move indoors')).toBeVisible()
    await box.getByRole('link', { name: 'See the camp schedule' }).click()
    await expect(page).toHaveURL(/\/en\/schedule#camp-\d+$/)
  })
})
