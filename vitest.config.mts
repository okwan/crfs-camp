import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tsconfigPaths from 'vite-tsconfig-paths'

const serverOnlyStub = fileURLToPath(new URL('./tests/unit/server-only-stub.ts', import.meta.url))
const shared = {
  plugins: [tsconfigPaths(), react()],
  // The real `server-only` package throws outside Next's server; tests run outside it.
  resolve: { alias: { 'server-only': serverOnlyStub } },
}

export default defineConfig({
  test: {
    projects: [
      {
        ...shared,
        // Plain logic, no database.
        test: { name: 'unit', environment: 'node', include: ['tests/unit/**/*.test.ts'] },
      },
      {
        ...shared,
        // Talks to the database in DATABASE_URL (with the sample data from `pnpm seed`).
        // One file at a time: they share that database.
        test: {
          name: 'int',
          environment: 'node',
          include: ['tests/int/**/*.int.spec.ts'],
          setupFiles: ['./vitest.setup.ts', './tests/int/setup.ts'],
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'text', 'html', 'json-summary'],
      // The app's logic: data rules, access rules, emails, sign-in, server actions and routes.
      // Screens (.tsx) and the 3D star are checked by the Playwright tests instead.
      include: [
        'src/access/**/*.ts',
        'src/admin/**/*.ts',
        'src/attendance/**/*.ts',
        'src/auth/**/*.ts',
        'src/collections/**/*.ts',
        'src/globals/**/*.ts',
        'src/guide/**/*.ts',
        'src/i18n/**/*.ts',
        'src/promo/**/*.ts',
        'src/schedule/**/*.ts',
        'src/server/**/*.ts',
        'src/signup/**/*.ts',
        'src/star/**/*.ts',
        'src/app/(frontend)/**/actions.ts',
        'src/app/(frontend)/**/route.ts',
      ],
      // shotCache uses the browser's Cache Storage, which only exists in a real browser.
      exclude: ['src/star/shotCache.ts'],
      // CI fails if any of these drops below 85%.
      thresholds: { lines: 85, statements: 85, functions: 85, branches: 85 },
    },
  },
})
