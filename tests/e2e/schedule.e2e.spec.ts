import { test, expect } from '@playwright/test'

// Needs the sample data from `pnpm seed` (sample week schedule and two updates).

test.describe('Camp schedule', () => {
  test('shows updates and a calendar that opens on the camp summer', async ({ page }) => {
    await page.goto('http://localhost:3000/en/schedule')
    await expect(page.getByRole('heading', { level: 1, name: 'Camp schedule' })).toBeVisible()

    const updates = page.locator('.updates')
    await expect(updates.getByText('What to bring each day')).toBeVisible()
    await expect(updates.locator('.update.is-urgent')).toContainText('park games move indoors')

    // Opens on July 2027 (the first camp day), not today's month.
    const cal = page.locator('.cal-frame')
    await expect(cal.getByRole('heading', { name: 'July 2027' })).toBeVisible()
    await expect(cal.getByText('Theme 1 · Welcome day')).toBeVisible()
    await expect(cal.getByText('Theme 4 · Showcase')).toBeVisible()

    // One button per weekly theme; picking one shows that week day by day.
    const weeks = page.locator('.cal-weeks')
    await expect(weeks.getByRole('button')).toHaveCount(5) // All weeks + four themes
    await weeks.getByRole('button', { name: /Theme 2/ }).click()
    await expect(page).toHaveURL(/#camp-\d+$/)
    await expect(page.locator('.cal-week-hours')).toContainText('9:00 a.m. – 1:00 p.m.')
    await expect(cal.getByText('Drop-off and name tags')).toBeVisible()
    await expect(cal.getByText('Theme 1 · Welcome day')).toHaveCount(0)

    await weeks.getByRole('button', { name: 'All weeks' }).click()
    await expect(cal.getByRole('heading', { name: 'July 2027' })).toBeVisible()

    await expect(page.getByRole('link', { name: 'Add to Google Calendar' })).toHaveAttribute(
      'href',
      /calendar\.google\.com\/calendar\/render\?cid=webcal%3A%2F%2F.+%2Fen%2Fschedule%2Fcalendar\.ics/,
    )
  })

  test('the week view shows each activity in full, short breaks included', async ({ page }) => {
    for (const [path, width] of [
      ['en', 1280],
      ['en', 820],
      ['zh', 1280],
    ] as const) {
      await page.setViewportSize({ width, height: 1000 })
      await page.goto(`http://localhost:3000/${path}/schedule`)
      await page.locator('.cal-week').nth(1).click()
      const acts = page.locator('.cal-act')
      await expect(acts.first()).toBeVisible()
      expect(await acts.count()).toBeGreaterThan(20)
      const cut = await acts.evaluateAll((els) =>
        els
          .filter((el) => {
            const box = el.getBoundingClientRect()
            return [...el.children].some((c) => {
              const r = c.getBoundingClientRect()
              if (!r.width) return false // left out on purpose where there is no room
              return (
                r.top < box.top - 1 ||
                r.bottom > box.bottom + 1 ||
                r.right > box.right + 1 ||
                c.scrollWidth > c.clientWidth + 1
              )
            })
          })
          .map((el) => el.textContent),
      )
      expect(cut, `${path} at ${width}px`).toEqual([])
    }
  })

  test('on a phone, a picked week reads as a day-by-day list', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('http://localhost:3000/en/schedule')
    await expect(page.locator('.cal-frame').getByRole('heading', { name: 'July 2027' })).toBeVisible()
    await page.locator('.cal-frame').getByText('Theme 3').first().click()
    const agenda = page.locator('.cal-agenda')
    await expect(agenda.locator('.day')).toHaveCount(5)
    await expect(agenda.locator('.day').first()).toContainText('Monday, July 19')
    await expect(agenda.locator('.day').first()).toContainText('Drop-off and name tags')
    await expect(page.locator('.cal-frame')).toBeHidden()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })

  test('the calendar feed lists every camp activity', async ({ request }) => {
    const res = await request.get('http://localhost:3000/en/schedule/calendar.ics')
    expect(res.headers()['content-type']).toContain('text/calendar')
    const body = await res.text()
    expect(body).toContain('BEGIN:VCALENDAR')
    expect(body).toContain('DTSTART;TZID=America/Vancouver:20270705T090000')
    expect(body).toContain('SUMMARY:Drop-off and name tags (Theme 1)')
    expect(body.match(/BEGIN:VEVENT/g)?.length).toBeGreaterThanOrEqual(4 * 5 * 5)
  })

  test('reads in Chinese', async ({ page }) => {
    await page.goto('http://localhost:3000/zh/schedule')
    await expect(page.getByRole('heading', { level: 1, name: '营会日程' })).toBeVisible()
    await expect(page.getByText('每天需要带的物品')).toBeVisible()
    await page
      .locator('.cal-weeks')
      .getByRole('button', { name: /主题一/ })
      .click()
    await expect(page.locator('.cal-frame').getByText('签到、领取名牌').first()).toBeVisible()
    await expect(page.getByRole('link', { name: '添加到 Google 日历' })).toBeVisible()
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
    // The link opens the calendar on that camp's week.
    await expect(page.locator('.cal-week[aria-pressed="true"]')).toContainText('Theme 1')
    await expect(page.locator('.cal-frame').getByText('Drop-off and name tags')).toBeVisible()
  })
})
