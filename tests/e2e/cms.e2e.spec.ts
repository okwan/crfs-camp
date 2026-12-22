import { test, expect, type APIRequestContext, type Browser } from '@playwright/test'

// The organizer's CMS shortcuts. Needs the sample data from `pnpm seed`.
// Signs in by password (no sign-in link races) and makes its own family, removed afterwards.

const B = 'http://localhost:3000'

async function organizer(browser: Browser) {
  const ctx = await browser.newContext()
  const login = await ctx.request.post(`${B}/api/users/login`, { data: { email: 'organizer@crfs.test', password: 'camp2027!' } })
  expect(login.ok()).toBeTruthy()
  return ctx
}

const api = async (req: APIRequestContext, method: 'post' | 'delete', path: string, data?: object) => {
  const res = await req[method](`${B}/api${path}`, data ? { data } : undefined)
  expect(res.ok(), `${method} ${path}: ${await res.text()}`).toBeTruthy()
  return (await res.json()).doc
}

/** A parent, child and sign-up waiting for payment in the first seeded camp. */
async function makeFamily(req: APIRequestContext, tag: string) {
  const camps = await (await req.get(`${B}/api/camps?where[name][equals]=Theme%201&depth=0`)).json()
  const stamp = `${Date.now()}`.slice(-6)
  const parent = await api(req, 'post', '/users', { email: `e2e-cms-${tag}-${stamp}@example.test`, password: 'camp2027!', name: `Quinn Payer${stamp}`, role: 'parent' })
  const camper = await api(req, 'post', '/campers', {
    guardian: parent.id,
    firstName: 'Rory',
    lastName: `Payer${stamp}`,
    dateOfBirth: '2018-03-03T00:00:00.000Z',
    emergencyContact: { name: 'Alex', phone: '604-555-0100' },
  })
  const reg = await api(req, 'post', '/registrations', {
    ticketCode: `CRFS-E${stamp}`,
    camper: camper.id,
    camp: camps.docs[0].id,
    guardian: parent.id,
    fee: 150,
  })
  const remove = async () => {
    await req.delete(`${B}/api/registrations/${reg.id}`)
    await req.delete(`${B}/api/campers/${camper.id}`)
    await req.delete(`${B}/api/users/${parent.id}`)
  }
  return { parent, camper, reg, stamp, remove }
}

test.describe('CMS for organizers', () => {
  test('marks a sign-up paid right from the list, found by the parent’s name', async ({ browser }) => {
    const ctx = await organizer(browser)
    const fam = await makeFamily(ctx.request, 'list')
    try {
      const page = await ctx.newPage()
      await page.goto(`${B}/admin/collections/registrations`)
      await page.getByPlaceholder(/Search by name, email or ticket/).fill(`Quinn Payer${fam.stamp}`)
      const row = page.locator('tbody tr', { hasText: `Payer${fam.stamp}` })
      await expect(row).toHaveCount(1)
      await row.getByRole('button', { name: 'Mark paid' }).click()
      await row.getByRole('button', { name: 'Yes, paid' }).click()
      await expect(row.locator('.crfs-pill')).toHaveText('Paid')
      const saved = await (await ctx.request.get(`${B}/api/registrations/${fam.reg.id}?depth=0`)).json()
      expect(saved.status).toBe('paid')
      expect(saved.paidAt).toBeTruthy()
    } finally {
      await fam.remove()
      await ctx.close()
    }
  })

  test('marks a sign-up paid from its page, and filters the list in one click', async ({ browser }) => {
    const ctx = await organizer(browser)
    const fam = await makeFamily(ctx.request, 'page')
    try {
      const page = await ctx.newPage()
      await page.goto(`${B}/admin/collections/registrations/${fam.reg.id}`)
      await expect(page.locator('.crfs-paybox')).toContainText(`CRFS-E${fam.stamp}`)
      await page.locator('.crfs-paybox').getByRole('button', { name: 'Mark paid' }).click()
      await page.locator('.crfs-paybox').getByRole('button', { name: 'Yes, paid' }).click()
      await expect(page.locator('.crfs-paybox--paid')).toBeVisible()
      await expect.poll(async () => (await (await ctx.request.get(`${B}/api/registrations/${fam.reg.id}?depth=0`)).json()).status).toBe('paid')

      await page.goto(`${B}/admin/collections/registrations`)
      await page.locator('.crfs-chips').getByRole('link', { name: /^Paid/ }).click()
      await expect(page).toHaveURL(/where%5Bstatus%5D%5Bequals%5D=paid|where\[status\]\[equals\]=paid/)
      await expect(page.locator('tbody .crfs-pill').first()).toHaveText('Paid')
      await expect(page.locator('tbody .crfs-pill', { hasText: 'Waiting for payment' })).toHaveCount(0)
    } finally {
      await fam.remove()
      await ctx.close()
    }
  })

  test('marks sign-ups paid together with one press, from the list and from a sign-up', async ({ browser }) => {
    const ctx = await organizer(browser)
    const [one, two] = [await makeFamily(ctx.request, 'pay1'), await makeFamily(ctx.request, 'pay2')]
    const code = `PAY-E${one.stamp}`
    const set = (id: number, data: object) => ctx.request.patch(`${B}/api/registrations/${id}`, { data })
    const status = async (id: number) => (await (await ctx.request.get(`${B}/api/registrations/${id}?depth=0`)).json()).status
    try {
      for (const f of [one, two]) await set(f.reg.id, { orderCode: code, fee: 150 })
      const page = await ctx.newPage()
      await page.goto(`${B}/admin/collections/registrations`)
      await page.getByPlaceholder(/Search by name, email or ticket/).fill(code)
      await expect(page.locator('tbody tr')).toHaveCount(2)
      const row = page.locator('tbody tr').first()
      await row.getByRole('button', { name: 'Mark paid' }).click()
      await expect(row.locator('.crfs-confirm')).toContainText('Received $300? This marks 2 sign-ups paid')
      await row.getByRole('button', { name: 'Yes, paid' }).click()
      await expect(page.locator('tbody .crfs-pill', { hasText: /^Paid$/ })).toHaveCount(2)

      for (const f of [one, two]) await set(f.reg.id, { status: 'awaiting_payment' })
      await page.goto(`${B}/admin/collections/registrations/${one.reg.id}`)
      const box = page.locator('.crfs-paybox')
      await expect(box).toContainText(`one e-transfer of $300, reference ${code}`)
      await box.getByRole('button', { name: 'Mark all 2 paid' }).click()
      await box.getByRole('button', { name: 'Yes, paid' }).click()
      await expect(page.locator('.crfs-paybox--paid')).toBeVisible()
      expect([await status(one.reg.id), await status(two.reg.id)]).toEqual(['paid', 'paid'])
    } finally {
      await one.remove()
      await two.remove()
      await ctx.close()
    }
  })

  test('asks with the number of families before an update emails them', async ({ browser }) => {
    const ctx = await organizer(browser)
    const page = await ctx.newPage()
    let id: string | undefined
    try {
      await page.goto(`${B}/admin/collections/updates/create`)
      await page.fill('#field-title', 'E2E CMS bus is late')
      await page.fill('#field-body', 'The bus will be 10 minutes late.')
      // Off until ticked: a plain save never emails anyone.
      await expect(page.locator('#field-emailFamilies')).not.toBeChecked()
      await page.getByText('Email these families when I save').click()
      await expect(page.locator('.crfs-emailbox__who')).toContainText(/This reaches \d+ famil/)
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      await expect(page.locator('.crfs-ask')).toContainText(/Email \d+ famil(y|ies) now\?/)
      await page.getByRole('button', { name: 'Save and send' }).click()
      await expect(page).toHaveURL(/\/admin\/collections\/updates\/\d+/)
      id = page.url().split('/').pop()
      await expect.poll(async () => (await (await ctx.request.get(`${B}/api/updates/${id}?depth=0`)).json()).notifiedAt).toBeTruthy()
    } finally {
      if (id) await ctx.request.delete(`${B}/api/updates/${id}`)
      await ctx.close()
    }
  })

  test('approves a Build-A-Star entry after seeing its picture and story, then offers the next', async ({ browser }) => {
    const ctx = await organizer(browser)
    const req = ctx.request
    const contests = await (await req.get(`${B}/api/contests?limit=1&depth=0`)).json()
    const me = (await (await req.get(`${B}/api/users/me`)).json()).user
    const make = (name: string) =>
      api(req, 'post', '/stars', { status: 'submitted', contest: contests.docs[0].id, starName: name, creatorName: 'Tess', bioEn: `${name} sings.`, choices: {}, guardian: me.id })
    const first = await make('E2E Nova')
    const second = await make('E2E Comet')
    try {
      const page = await ctx.newPage()
      await page.goto(`${B}/admin/collections/stars/${first.id}`)
      const review = page.locator('.crfs-review')
      await expect(review.getByRole('heading', { name: 'E2E Nova' })).toBeVisible()
      await expect(review).toContainText('E2E Nova sings.')
      await expect(review.locator('.kid-thumb')).toBeVisible()
      await review.getByRole('button', { name: /Approve/ }).click()
      await expect(review.locator('.crfs-pill')).toHaveText('Approved (public)')
      await expect.poll(async () => (await (await req.get(`${B}/api/stars/${first.id}?depth=0`)).json()).status).toBe('approved')
      await review.getByRole('link', { name: /Next star waiting/ }).click()
      await expect(page).toHaveURL(/\/admin\/collections\/stars\/\d+$/)
      await expect(page.locator('.crfs-review h2')).toBeVisible()
    } finally {
      await req.delete(`${B}/api/stars/${first.id}`)
      await req.delete(`${B}/api/stars/${second.id}`)
      await ctx.close()
    }
  })

  test('lists fit a phone screen: each sign-up is a card with its status in view', async ({ browser }) => {
    const ctx = await organizer(browser)
    const page = await ctx.newPage()
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(`${B}/admin/collections/registrations`)
    const row = page.locator('tbody tr').first()
    await expect(row).toBeVisible()
    await expect(page.locator('thead')).toBeHidden()
    const pill = row.locator('.crfs-pill')
    await expect(pill).toBeInViewport()
    const box = await pill.boundingBox()
    expect(box!.x + box!.width).toBeLessThanOrEqual(390)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await ctx.close()
  })

  test('adds many photos to a camp from the Photos page, after the consent check', async ({ browser }) => {
    const ctx = await organizer(browser)
    const page = await ctx.newPage()
    await page.goto(`${B}/admin/collections/photos`)
    const box = page.locator('.crfs-upload')
    await expect(box.getByRole('heading', { name: /Add photos/ })).toBeVisible()
    await box.getByLabel('Camp').selectOption({ label: 'Theme 1' })
    const stamp = `${Date.now()}`.slice(-6)
    await box.getByLabel(/Caption/).fill(`e2e drop ${stamp}`)
    // A tiny but real PNG, twice.
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    )
    const files = [1, 2].map((i) => ({ name: `e2e-${stamp}-${i}.png`, mimeType: 'image/png', buffer: png }))
    const input = box.locator('input[type=file]')
    // Without the consent tick nothing goes up.
    await input.setInputFiles(files)
    await expect(box.getByRole('status')).toHaveText(/Tick the photo consent box first/)
    await box.getByLabel('Everyone in these photos has photo consent').check()
    await input.setInputFiles(files)
    await expect(box.getByRole('status')).toContainText('2 photos added.', { timeout: 30_000 })
    await expect(box.getByRole('link', { name: /See the album/ })).toBeVisible()

    const made = await (await ctx.request.get(`${B}/api/photos?where[caption][equals]=e2e drop ${stamp}&depth=0`)).json()
    expect(made.docs).toHaveLength(2)
    for (const p of made.docs) await ctx.request.delete(`${B}/api/photos/${p.id}`)
    await ctx.close()
  })
})
