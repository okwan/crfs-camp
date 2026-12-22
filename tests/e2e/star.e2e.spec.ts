import { test, expect, type Page } from '@playwright/test'

import { DEFAULT_CHOICES, cleanCreatorName, cleanDetail, randomLook, validChoices } from '../../src/star/options'
import { dailyShuffle, rankStars } from '../../src/star/ranking'

// Needs the sample data from `pnpm seed` (Build-A-Star 2027 open for entries, four approved sample stars).

async function signIn(page: Page, email: string) {
  await page.goto('http://localhost:3000/en/sign-in')
  await page.fill('#email', email)
  await page.click('button[type=submit]')
  const link = await page.locator('.dev-note a').getAttribute('href')
  await page.goto(link!)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/en\/account$/)
}

test.describe('Build-A-Star', () => {
  // The voting test moves the contest dates, so these run one at a time.
  test.describe.configure({ mode: 'serial' })

  test('the gallery shows approved stars to everyone', async ({ page }) => {
    await page.goto('http://localhost:3000/en/star')
    await expect(page.locator('.star-section .star-card').first()).toBeVisible()
    await expect(page.getByText('Melody Highnote')).toBeVisible()
  })

  test('a child builds a star and a parent enters it', async ({ page, request }) => {
    // The whole studio walk-through with a software GPU takes most of the default 30 s in CI.
    test.slow()
    // Each account may write 10 stories per contest, so clear this family's earlier test stars.
    await request.post('http://localhost:3000/api/users/login', { data: { email: 'organizer@crfs.test', password: 'camp2027!' } })
    const old = await request.get('http://localhost:3000/api/stars?depth=0&limit=100&where[guardian.email][equals]=jiwoo.park@crfs.test')
    for (const s of ((await old.json()).docs ?? []) as { id: number }[]) await request.delete(`http://localhost:3000/api/stars/${s.id}`)
    await signIn(page, 'jiwoo.park@crfs.test') // each spec uses its own family
    await page.goto('http://localhost:3000/en/star/build')
    await page.waitForLoadState('networkidle')
    // The studio: pick from tabs in any order, then write the story.
    await page.getByRole('button', { name: 'Actor', exact: true }).click()
    await page.getByRole('tab', { name: 'Hair' }).click()
    await page.getByRole('button', { name: 'Ponytail', exact: true }).click()
    await page.getByRole('tab', { name: 'Face' }).click()
    await page.getByRole('button', { name: 'Star eyes', exact: true }).click()
    await page.getByLabel('Eye size').fill('4')
    await page.getByRole('tab', { name: 'Outfit' }).click()
    await page.getByRole('button', { name: 'Tuxedo', exact: true }).click()
    // Making a star without a name sends you to the Story tab.
    await page.getByRole('button', { name: 'Make my star!' }).click()
    await expect(page.getByText('Add your first name or nickname first.')).toBeVisible()
    await page.getByLabel('First name or nickname').fill('Hana')
    await page.getByRole('button', { name: 'Jazz hands' }).click()
    await page.getByRole('button', { name: 'Make my star!' }).click()
    await expect(page.locator('.star-name')).not.toBeEmpty()
    await expect(page.getByText('Made by Hana')).toBeVisible()

    // Play mode: walk to the first floating star with the arrow keys, then dance.
    await expect(page.locator('.play-cta')).toBeInViewport()
    await page.getByRole('button', { name: 'Play with my star' }).click()
    await expect(page.locator('.play-stage[data-ready]')).toBeVisible({ timeout: 30_000 })
    await page.keyboard.down('ArrowDown')
    await expect(page.locator('.play-count')).toContainText('1 of 8 stars')
    await page.keyboard.up('ArrowDown')
    await page.getByRole('button', { name: 'Robot', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Robot', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Escape')
    await expect(page.locator('dialog.play')).toHaveCount(0)

    const enter = page.getByRole('button', { name: 'Enter my star' })
    await expect(enter).toBeDisabled() // needs the parent's consent
    await page.locator('.enter-box input[type=checkbox]').check()
    await enter.click()
    await expect(page.locator('.entered')).toBeVisible()

    await page.goto('http://localhost:3000/en/star')
    await expect(page.locator('.star-section').first()).toContainText('Waiting for approval')
    // The family can play with it from here too.
    await page.waitForLoadState('networkidle')
    await page.locator('.star-section').first().locator('.play-pill').first().click()
    // The stage loads on this first tap while the page is still drawing its stars: slow on a software GPU.
    await expect(page.locator('.play-stage[data-ready]')).toBeVisible({ timeout: 30_000 })
    await page.keyboard.press('Escape')
    await expect(page.locator('dialog.play')).toHaveCount(0)
  })

  test('free text keeps only safe, non-personal words', () => {
    expect(cleanDetail('loves purple, call 604-555-1234 or me@x.com')).not.toMatch(/\d|@/)
    expect(cleanDetail('I hate broccoli')).toBe('')
    expect(cleanDetail('says hello to everyone')).toBe('says hello to everyone')
    expect(cleanCreatorName('Hana Park')).toBe('Hana')
  })

  test('new look picks are checked, and older stars without them still load', () => {
    const base = { creatorName: 'Hana', performerType: 'actor', skin: 1, hairStyle: 'bob', hairColour: 1, outfit: 1, accent: 2, accessory: 'mask', move: 'spin', funFact: 'pancakes', detail: '' }
    expect(validChoices(base)?.eyes).toBe('round')
    expect(validChoices({ ...base, eyes: 'starry', glow: 4 })?.glow).toBe(4)
    expect(validChoices({ ...base, eyes: 'laser' })).toBeNull()
    expect(validChoices({ ...base, blush: 9 })).toBeNull()
    expect(validChoices(randomLook({ ...DEFAULT_CHOICES, creatorName: 'Kai' }))).not.toBeNull()
  })

  test('ranking shares places on a tie and the daily shuffle is stable', () => {
    const stars = [
      { id: 1, votes: 5 },
      { id: 2, votes: 9 },
      { id: 3, votes: 5 },
      { id: 4, votes: 2 },
      { id: 5, votes: 0 },
    ]
    expect(rankStars(stars).map((r) => [r.star.id, r.place])).toEqual([
      [2, 1],
      [1, 2],
      [3, 2],
    ])
    expect(rankStars([{ id: 1, votes: 0 }])).toEqual([])
    const a = dailyShuffle(stars, '2027-06-02').map((s) => s.id)
    expect(dailyShuffle(stars, '2027-06-02').map((s) => s.id)).toEqual(a)
    expect([...a].sort()).toEqual([1, 2, 3, 4, 5])
  })

  test('families vote while voting is open, and winners show once published', async ({ browser }) => {
    const organizer = await browser.newPage()
    await signIn(organizer, 'organizer@crfs.test')
    const api = (path: string, method = 'GET', body?: object) =>
      organizer.evaluate(
        async ({ path, method, body }) => {
          const res = await fetch(path, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: body ? JSON.stringify(body) : undefined,
          })
          return res.json()
        },
        { path: `http://localhost:3000/api${path}`, method, body },
      )
    const found = await api('/contests?where[year][equals]=2027&limit=1')
    const contest = found.docs[0]
    const original = {
      entriesClose: contest.entriesClose,
      votingOpens: contest.votingOpens,
      votingCloses: contest.votingCloses,
      resultsPublished: contest.resultsPublished ?? false,
    }
    const day = 86_400_000
    const iso = (ms: number) => new Date(Date.now() + ms).toISOString()
    try {
      await api(`/contests/${contest.id}`, 'PATCH', { entriesClose: iso(-2 * day), votingOpens: iso(-day), votingCloses: iso(day) })

      const page = await browser.newPage()
      await signIn(page, 'maria.santos@crfs.test')
      await page.goto('http://localhost:3000/en/star')
      await page.waitForLoadState('networkidle')
      await expect(page.getByText('3 of 3 votes left')).toBeVisible()
      // Nobody can follow the count while voting is open.
      expect(await page.content()).not.toContain('"votes"')

      await page.getByRole('button', { name: 'Vote for Melody Highnote' }).click()
      await expect(page.getByText('2 of 3 votes left')).toBeVisible()
      await page.getByRole('button', { name: 'Vote for Ziggy Encore' }).click()
      await page.getByRole('button', { name: 'Vote for Luna Quickstep' }).click()
      await expect(page.getByText('0 of 3 votes left')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Vote for Sparkle Twirlington' })).toBeDisabled()
      // Changing your mind gives the vote back.
      await page.getByRole('button', { name: 'Take back your vote for Luna Quickstep' }).click()
      await expect(page.getByText('1 of 3 votes left')).toBeVisible()
      await page.reload()
      await expect(page.getByText('1 of 3 votes left')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Take back your vote for Melody Highnote' })).toHaveAttribute('aria-pressed', 'true')

      // After voting closes, organizers publish the results.
      await api(`/contests/${contest.id}`, 'PATCH', { votingCloses: iso(-60_000) })
      await page.reload()
      await expect(page.getByText('The winners will be announced soon')).toBeVisible()
      await api(`/contests/${contest.id}`, 'PATCH', { resultsPublished: true })
      await page.reload()
      const podium = page.locator('.podium')
      await expect(podium).toContainText('Melody Highnote')
      await expect(podium).toContainText('Ziggy Encore')
      await expect(podium).toContainText('1st place')
    } finally {
      await api(`/contests/${contest.id}`, 'PATCH', original)
      // Clear the test votes so the sample data stays as seeded.
      const votes = await api('/votes?limit=100&depth=0')
      for (const v of votes.docs ?? []) await api(`/votes/${v.id}`, 'DELETE')
    }
  })
})
