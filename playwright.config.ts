import { defineConfig, devices } from '@playwright/test'

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
import 'dotenv/config'

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './tests/e2e',
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* One at a time on CI: some specs share seeded accounts, and two sign-ins to one account at
     the same instant can drop one of the sessions (Payload saves the session list whole). */
  workers: process.env.CI ? 1 : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: process.env.CI ? [['line'], ['html', { open: 'never' }]] : 'html',
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('/')`. */
    // baseURL: 'http://localhost:3000',

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], channel: 'chromium' },
      testIgnore: /phone\.e2e/,
    },
    // Phone checks (tests/e2e/phone.e2e.spec.ts). Both run in Chromium with the phone's
    // screen size, pixel density, touch and user agent: the iPhone one is not real Safari,
    // so real-device checks are still worth doing.
    {
      name: 'iphone',
      use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' },
      testMatch: /phone\.e2e/,
    },
    {
      name: 'android',
      use: { ...devices['Pixel 7'] },
      testMatch: /phone\.e2e/,
    },
  ],
  // PHONE_BASE_URL points the phone checks at another site, so no local server is needed then.
  webServer: process.env.PHONE_BASE_URL ? undefined : {
    command: 'pnpm dev',
    reuseExistingServer: true,
    // The admin tests log in through the form, so turn off the dev auto-login.
    env: { DEV_AUTO_LOGIN: 'false' },
    url: 'http://localhost:3000',
    timeout: 180_000,
  },
})
