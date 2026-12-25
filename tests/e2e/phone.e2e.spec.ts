import { test, expect, type Page, type TestInfo } from '@playwright/test'

import { MOVES } from '../../src/star/options'

/**
 * Phone check: walks the main pages in English and Chinese on a phone-sized screen
 * (the "iphone" and "android" projects in playwright.config.ts) and fails when a page
 * scrolls sideways, throws a script error, logs a console error or doesn't load.
 * A full-page screenshot of every page is attached to the report.
 *
 * Locally (default) it also signs in as the seeded accounts and taps through sign-up,
 * the ticket, roll call, photos and Build-A-Star. Needs `pnpm seed`.
 *
 * Against another site, only the public pages run (nobody can be signed in there):
 *   PHONE_BASE_URL=https://crfs-camp.vercel.app pnpm exec playwright test --project=iphone --project=android
 */

const BASE = (process.env.PHONE_BASE_URL || 'http://localhost:3000').replace(/\/$/, '')
const LOCAL = /localhost|127\.0\.0\.1/.test(BASE)
const LOCALES = ['en', 'zh'] as const
const PASSWORD = 'camp2027!'

// Known harmless noise: Playwright's screenshot caret hiding, dev-only messages, and
// WebGL warnings from the software GPU in headless Chromium.
const IGNORED = [
  /caret-color/i,
  /Download the React DevTools/i,
  /\[HMR\]/,
  /\[Fast Refresh\]/,
  /WebGL|GPU stall|GL_/i,
]

function watchErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`script error: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error' && !IGNORED.some((r) => r.test(m.text())))
      errors.push(`console: ${m.text()}`)
  })
  return errors
}

/** Things that stick out past the right edge and make the page scroll sideways. */
async function sidewaysOverflow(page: Page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth
    const scrolls = document.documentElement.scrollWidth > vw + 1
    if (!scrolls) return null
    const out: string[] = []
    for (const el of Array.from(document.querySelectorAll('body *'))) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.right <= vw + 1) continue
      // Skip children of something that already clips or scrolls them.
      let p = el.parentElement
      let clipped = false
      while (p && p !== document.body) {
        const s = getComputedStyle(p)
        if (s.overflowX !== 'visible' && p.getBoundingClientRect().right <= vw + 1) {
          clipped = true
          break
        }
        p = p.parentElement
      }
      if (clipped) continue
      const cls =
        typeof el.className === 'string' && el.className
          ? `.${el.className.trim().split(/\s+/).join('.')}`
          : ''
      out.push(`${el.tagName.toLowerCase()}${cls} (right edge ${Math.round(r.right)}px > ${vw}px)`)
      if (out.length >= 8) break
    }
    return { scrollWidth: document.documentElement.scrollWidth, width: vw, elements: out }
  })
}

/**
 * Text that spills out of its own box and prints over its neighbours, like a long value in a
 * narrow column of a stat row (the camp list's Ages / Fee / Spots). Looks at every element that
 * holds text itself; ones that clip or scroll their content on purpose are left out.
 */
async function spilledText(page: Page) {
  return page.evaluate(() => {
    const out: string[] = []
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('main *'))) {
      const own = Array.from(el.childNodes).some(
        (n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim(),
      )
      if (!own || el.closest('svg, canvas, .visually-hidden, [aria-hidden="true"], .cal-frame'))
        continue
      const s = getComputedStyle(el)
      if (s.display === 'inline' || s.display === 'contents' || s.overflowX !== 'visible') continue
      if (el.getBoundingClientRect().width === 0) continue
      if (el.scrollWidth > el.clientWidth + 2) {
        const cls =
          typeof el.className === 'string' && el.className
            ? `.${el.className.trim().split(/\s+/).join('.')}`
            : ''
        out.push(
          `${el.tagName.toLowerCase()}${cls} "${el.textContent!.trim().slice(0, 40)}" (${el.scrollWidth}px in ${el.clientWidth}px)`,
        )
      }
      if (out.length >= 8) break
    }
    return out
  })
}

/** Siblings in these rows must not sit on top of each other. */
const ROWS = ['.act-facts', '.act-date', '.camp-option-body', '.camp-option-side', '.cal-weeks']

async function overlappingRowItems(page: Page) {
  return page.evaluate((rows) => {
    const out: string[] = []
    for (const row of Array.from(document.querySelectorAll(rows.join(',')))) {
      const kids = Array.from(row.children).filter((k) => {
        const r = k.getBoundingClientRect()
        return r.width > 0 && r.height > 0 && !k.matches('.visually-hidden')
      })
      for (let i = 0; i < kids.length; i++) {
        for (let j = i + 1; j < kids.length; j++) {
          const a = kids[i].getBoundingClientRect()
          const b = kids[j].getBoundingClientRect()
          const w = Math.min(a.right, b.right) - Math.max(a.left, b.left)
          const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
          if (w > 2 && h > 2)
            out.push(
              `${row.className}: "${kids[i].textContent!.trim().slice(0, 25)}" overlaps "${kids[j].textContent!.trim().slice(0, 25)}"`,
            )
        }
      }
    }
    return out
  }, ROWS)
}

/** Saves a screenshot in test-results (kept after the run) and attaches it to the report. */
async function shot(page: Page, testInfo: TestInfo, name: string, fullPage = false) {
  const path = testInfo.outputPath(`${name}.png`)
  await page.screenshot({ path, fullPage })
  await testInfo.attach(name, { path, contentType: 'image/png' })
}

async function checkPage(
  page: Page,
  testInfo: TestInfo,
  path: string,
  name: string,
  errors: string[],
) {
  const res = await page.goto(`${BASE}${path}`)
  expect(res?.status(), `${path} loads`).toBeLessThan(400)
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(300)
  await shot(page, testInfo, name, true)
  const overflow = await sidewaysOverflow(page)
  expect(overflow, `${path} scrolls sideways: ${JSON.stringify(overflow)}`).toBeNull()
  // Every menu link shows in full (the menu clips them, so the check above can't see this).
  const cut = await page
    .locator('header nav a')
    .evaluateAll((links) =>
      links
        .filter((a) => a.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
        .map((a) => a.textContent),
    )
  expect(cut, `${path}: menu links cut off at the edge`).toEqual([])
  expect(await spilledText(page), `${path}: text spills out of its box`).toEqual([])
  expect(await overlappingRowItems(page), `${path}: items in a row overlap`).toEqual([])
  expect(errors, `${path} has errors`).toEqual([])
}

async function logIn(page: Page, email: string) {
  const res = await page.request.post(`${BASE}/api/users/login`, {
    data: { email, password: PASSWORD },
  })
  expect(res.ok(), `log in as ${email}`).toBeTruthy()
}

const PUBLIC_PAGES = [
  '',
  '/sign-in',
  '/schedule',
  '/star',
  '/watch',
  '/donate',
  '/sponsor',
  '/contact',
  '/privacy',
  '/terms',
]

test.describe('Phone: public pages', () => {
  for (const locale of LOCALES) {
    for (const p of PUBLIC_PAGES) {
      test(`${locale}${p || ' home'}`, async ({ page }, testInfo) => {
        const errors = watchErrors(page)
        // The start-up screen shows once per device; skip it so the screenshot shows the page.
        await page.addInitScript(() => localStorage.setItem('crfs-intro-seen', '1'))
        await checkPage(
          page,
          testInfo,
          `/${locale}${p}`,
          `${locale}${p.replace(/\//g, '-') || '-home'}`,
          errors,
        )
      })
    }
  }

  test('the menu fits and every link works by tap', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('crfs-intro-seen', '1'))
    await page.goto(`${BASE}/en`)
    // The page streams in: until it lands, the real header sits in a hidden holder.
    const links = page.locator('header nav.mainnav a')
    await expect(links.first()).toBeVisible()
    const n = await links.count()
    expect(n).toBeGreaterThan(2)
    for (let i = 0; i < n; i++) {
      const box = await links.nth(i).boundingBox()
      expect(box, `menu link ${i} is on screen`).not.toBeNull()
      expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1)
      // Fingers need about 40px; 32px is the least we accept.
      expect(box!.height, `menu link ${i} is tall enough to tap`).toBeGreaterThanOrEqual(32)
    }
  })
})

// The iPhone and Android runs can happen at the same time, so each signs in as its own
// seeded accounts (two logins of one account at the same instant can drop one session).
const ACCOUNTS = {
  iphone: { parent: 'parent@crfs.test', staff: 'leader@crfs.test', star: 'wei.zhang@crfs.test' },
  android: {
    parent: 'maria.santos@crfs.test',
    staff: 'organizer@crfs.test',
    star: 'grace.lee@crfs.test',
  },
} as const
const accounts = (testInfo: TestInfo) =>
  ACCOUNTS[testInfo.project.name === 'android' ? 'android' : 'iphone']

test.describe('Phone: signed-in flows', () => {
  test.skip(!LOCAL, 'Signed-in flows only run against a local seeded site')
  // Tidy up the families the sign-up test makes, so test children don't pile up in the roll call.
  test.afterAll(async ({}, testInfo) => {
    if (!LOCAL) return
    // Loaded here, not at the top: it opens the database, which a live-site run doesn't have.
    const { removeFamilies } = await import('../helpers/seedUser')
    await removeFamilies(
      '@example.test',
      new RegExp(`^phone-.*-${testInfo.project.name}@example\\.test$`),
    )
  })

  for (const locale of LOCALES) {
    test(`${locale}: a parent's account, ticket, schedule and photos`, async ({
      page,
    }, testInfo) => {
      const errors = watchErrors(page)
      await logIn(page, accounts(testInfo).parent)
      await checkPage(page, testInfo, `/${locale}/account`, `${locale}-account-parent`, errors)
      const ticket = await page.locator('a[href*="/tickets/"]').first().getAttribute('href')
      await checkPage(page, testInfo, ticket!, `${locale}-ticket`, errors)
      await expect(page.locator('.ticket-title')).not.toBeEmpty()
      // The QR code must be big enough for a phone camera to read off another phone.
      const qr = page.locator('.checkin-qr-code svg')
      await expect(qr).toBeVisible()
      expect((await qr.boundingBox())!.width).toBeGreaterThanOrEqual(120)
      await checkPage(page, testInfo, `/${locale}/schedule`, `${locale}-schedule-parent`, errors)
      await checkPage(page, testInfo, `/${locale}/photos`, `${locale}-photos`, errors)
      await page.locator('a[href*="/photos/"]').first().tap()
      await expect(page.locator('.photo-grid li').first()).toBeVisible()
      await page.waitForLoadState('networkidle')
      await page.locator('.photo-grid button').first().tap()
      await expect(page.locator('dialog.lightbox')).toBeVisible()
      // The big photo actually loads.
      await expect
        .poll(() =>
          page
            .locator('dialog.lightbox img')
            .evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth),
        )
        .toBeGreaterThan(0)
      await shot(page, testInfo, `${locale}-photo-open`)
      // The close button must be reachable on a phone screen.
      const close = page.locator('dialog.lightbox button').first()
      await expect(close).toBeInViewport()
      await page.keyboard.press('Escape')
      await expect(page.locator('dialog.lightbox')).toBeHidden()
      expect(errors).toEqual([])
    })

    test(`${locale}: a parent opens their child's star and daily report`, async ({ page }, testInfo) => {
      // Two pages with the 3D star, drawn by a software GPU, take most of 30 s in CI.
      test.slow()
      const errors = watchErrors(page)
      await logIn(page, accounts(testInfo).parent)
      await page.goto(`${BASE}/${locale}/account`)
      const kid = page.locator('.kid-card').first()
      await expect(kid).toBeVisible()
      const href = (await kid.getAttribute('href'))!
      await checkPage(page, testInfo, href, `${locale}-kid-profile`, errors)
      await expect(page.locator('.report h2')).toBeVisible()
      await checkPage(page, testInfo, `${href}/edit`, `${locale}-kid-star-edit`, errors)
      // The seeded prizes open in July 2027, so some items show as locked until then.
      await page.locator('.studio-tab').nth(4).tap()
      await expect(page.locator('.tile.is-locked').first()).toBeDisabled()
      await page.locator('.studio-finish').tap()
      await page.waitForURL((u) => u.pathname === href)
      // Play mode opens over the page with the saved star, and closes again.
      const song = page.waitForResponse(/\/music\/.+\.mp3$/)
      await page.locator('.profile-photo button').tap()
      await expect(page.locator('.play-stage[data-ready]')).toBeVisible({ timeout: 30_000 })
      await expect(page.locator('.play-dances .chip')).toHaveCount(MOVES.length)
      const dance = page.locator('.play-dances .chip').nth(1)
      await dance.tap()
      await expect(dance).toHaveAttribute('aria-pressed', 'true')
      // Walking off (here with a tap on the stage) ends the dance.
      const stage = (await page.locator('.play-stage').boundingBox())!
      await page.touchscreen.tap(stage.x + stage.width * 0.7, stage.y + stage.height * 0.62)
      await expect(dance).toHaveAttribute('aria-pressed', 'false')
      expect(await sidewaysOverflow(page)).toBeNull()
      await shot(page, testInfo, `${locale}-play`)
      // Music plays until it's turned off, and stays off next time.
      expect((await song).status()).toBe(200)
      const sound = page.locator('.play-sound')
      await expect(sound).toHaveAttribute('aria-pressed', 'true')
      await sound.tap()
      await expect(sound).toHaveAttribute('aria-pressed', 'false')
      expect(await page.evaluate(() => localStorage.getItem('star-music'))).toBe('off')
      await page.locator('.play-done').tap()
      await expect(page.locator('dialog.play')).toHaveCount(0)
      expect(errors).toEqual([])
    })

    test(`${locale}: a leader takes roll call by tapping`, async ({ page }, testInfo) => {
      const errors = watchErrors(page)
      await logIn(page, accounts(testInfo).staff)
      await checkPage(page, testInfo, `/${locale}/attendance`, `${locale}-attendance`, errors)
      const href = await page.locator('a[href*="/attendance/"]').first().getAttribute('href')
      // Day 5 (the desktop spec uses Days 3 and 4), and a different child for each phone
      // and language, found by name, so runs at the same time never touch the same mark.
      await checkPage(page, testInfo, `${href}?date=2027-07-09`, `${locale}-rollcall`, errors)
      const pick = (locale === 'zh' ? 1 : 0) + (testInfo.project.name === 'android' ? 2 : 0)
      const name = ['Ethan Lee', 'Lily Zhang', 'Noah Santos', 'Hana Park'][pick] // seeded campers
      const here = () => page.locator('.camper-row', { hasText: name }).locator('.mark-present')
      if ((await here().getAttribute('aria-pressed')) === 'true') {
        await here().tap()
        await expect(here()).toHaveAttribute('aria-pressed', 'false')
      }
      const box = (await here().boundingBox())!
      expect(box.height, 'roll call buttons are big enough to tap').toBeGreaterThanOrEqual(40)
      await here().tap()
      await expect(here()).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator('.rollcall-sync')).not.toHaveClass(/is-offline/)
      await page.waitForLoadState('networkidle')
      await page.reload()
      await expect(here()).toHaveAttribute('aria-pressed', 'true')
      // Clear it again.
      await here().tap()
      await expect(here()).toHaveAttribute('aria-pressed', 'false')
      await page.waitForLoadState('networkidle')
      expect(errors).toEqual([])
    })

    test(`${locale}: a new family signs up on a phone`, async ({ page }, testInfo) => {
      const errors = watchErrors(page)
      const email = `phone-${locale}-${Date.now()}-${testInfo.project.name}@example.test`
      await page.goto(`${BASE}/${locale}/sign-in`)
      await page.fill('#email', email)
      await page.locator('button[type=submit]').first().tap()
      const link = await page.locator('.dev-note a').getAttribute('href')
      await page.goto(link!)
      await page.waitForLoadState('networkidle')
      // A quick double tap on "Sign in" must still sign in (the link only works once).
      const signIn = page.locator('main form button').first()
      await signIn.evaluate((b: HTMLButtonElement) => {
        b.click()
        setTimeout(() => b.click(), 60) // while the first is still on its way
      })
      await expect(page).toHaveURL(new RegExp(`/${locale}/account$`))

      await checkPage(page, testInfo, `/${locale}/sign-up`, `${locale}-signup-empty`, errors)
      // Submitting empty shows the errors without moving anything sideways.
      await page.locator('button[type=submit]').last().tap()
      await expect(page.locator('.form-error')).toBeVisible()
      await shot(page, testInfo, `${locale}-signup-errors`, true)
      expect(await sidewaysOverflow(page)).toBeNull()

      // It goes to the first missed answer.
      await expect(page.locator('#n1-firstName')).toBeFocused()
      await expect(page.locator('#n1-firstName')).toBeInViewport()

      const child = async (key: string, first: string, weeks: number) => {
        await page.fill(`#${key}-firstName`, first)
        await page.fill(`#${key}-lastName`, 'Phone')
        await page.fill(`#${key}-dateOfBirth`, '2019-03-02')
        for (let i = 0; i < weeks; i++) await page.locator(`input[name=${key}-camps]:not([disabled])`).nth(i).check()
        await page.locator(`input[name=${key}-photos][value=yes]`).check()
        await page.locator(`input[name=${key}-video][value=no]`).check()
      }
      await child('n1', 'Mia', 2)
      await page.locator('.signup .btn-inline').tap()
      await expect(page.locator('#n2-firstName')).toBeFocused()
      await child('n2', 'Leo', 1)
      await page.fill('#guardianName', 'Grace Phone')
      await page.fill('#guardianPhone', '604-555-0123')
      await page.fill('#emergencyName', 'Wei Phone')
      await page.fill('#emergencyPhone', '604-555-0456')
      await expect(page.locator('.check')).toContainText(/Mia.*Leo/)
      await page.locator('input[name=waiverAgree]').check()
      await page.fill('#waiverName', 'Grace Phone')
      await expect(page.locator('.signup-total')).toContainText('$450')
      await shot(page, testInfo, `${locale}-signup-filled`, true)
      expect(await sidewaysOverflow(page)).toBeNull()
      await page.locator('button[type=submit]').last().tap()
      await expect(page).toHaveURL(new RegExp(`/${locale}/payments/PAY-[A-Z0-9]{6}\\?new=1$`))
      await expect(page.locator('.pay-list')).toContainText('$450')
      await expect(page.locator('.mini-ticket')).toHaveCount(3)
      await shot(page, testInfo, `${locale}-signup-payment`, true)
      expect(await sidewaysOverflow(page)).toBeNull()
      await page.locator('.mini-ticket').first().tap()
      await expect(page.locator('.ticket-title')).toHaveText('Mia Phone')
      await shot(page, testInfo, `${locale}-signup-ticket`, true)
      expect(await sidewaysOverflow(page)).toBeNull()
      expect(errors).toEqual([])
    })
  }

  test('Build-A-Star studio works by tapping', async ({ page }, testInfo) => {
    // Every tab in both languages, with the 3D star drawn by a software GPU, takes most of 30 s in CI.
    test.slow()
    const errors = watchErrors(page)
    await logIn(page, accounts(testInfo).star)
    for (const locale of LOCALES) {
      await checkPage(page, testInfo, `/${locale}/star/build`, `${locale}-star-studio`, errors)
      // Every studio tab opens and fits the screen.
      const tabs = page.getByRole('tab')
      const n = await tabs.count()
      expect(n).toBeGreaterThan(2)
      for (let i = 0; i < n; i++) {
        await tabs.nth(i).tap()
        await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true')
        expect(await sidewaysOverflow(page), `studio tab ${i} fits`).toBeNull()
      }
      await shot(page, testInfo, `${locale}-star-last-tab`)
    }
    expect(errors).toEqual([])
  })
})
