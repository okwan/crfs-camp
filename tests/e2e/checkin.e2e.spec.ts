import { test, expect, type Browser } from '@playwright/test'

// Needs the sample data from `pnpm seed`. The organizer signs in by password so this
// doesn't race other specs' sign-in links.

const B = 'http://localhost:3000'

async function organizer(browser: Browser) {
  const ctx = await browser.newContext()
  const login = await ctx.request.post(`${B}/api/users/login`, {
    data: { email: 'organizer@crfs.test', password: 'camp2027!' },
  })
  expect(login.ok()).toBeTruthy()
  return ctx
}

test.describe('Ticket check-in', () => {
  test('the ticket shows a QR code that opens the check-in page', async ({ browser }) => {
    const ctx = await organizer(browser)
    const regs = await (await ctx.request.get(`${B}/api/registrations?limit=50&depth=1`)).json()
    const reg = regs.docs.find((r: { camper: { firstName: string }; status: string }) => r.camper.firstName === 'Ethan')
    expect(reg).toBeTruthy()

    const page = await ctx.newPage()
    await page.goto(`${B}/en/tickets/${reg.ticketCode}`)
    await expect(page.locator('.checkin-qr svg')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Show this at drop-off' })).toBeVisible()

    // Staff see the camper (and, outside camp days, that there's no camp today).
    await page.goto(`${B}/en/check-in/${reg.ticketCode}`)
    await expect(page.locator('.checkin-name')).toHaveText('Ethan Lee')
    await expect(page.getByText('There’s no camp today.')).toBeVisible()
    await ctx.close()

    // Anyone else learns nothing about the camper.
    const anon = await browser.newPage()
    await anon.goto(`${B}/en/check-in/${reg.ticketCode}`)
    await expect(anon.getByText('At drop-off, sign your child in on the paper sheet and show this code to a camp leader.')).toBeVisible()
    await expect(anon.locator('body')).not.toContainText('Ethan')
  })
})
