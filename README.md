# crfs-camp

Web app for CRFS (Christian Respite Family Service) Summer Camps, starting with summer 2027.
It promotes the camps, signs campers up, and keeps families and leaders informed during camp.
Built to be reused every summer: each year is a "season" set up by organizers in the CMS.

## Stack

- [Next.js](https://nextjs.org) (App Router, TypeScript)
- [Payload CMS](https://payloadcms.com) inside the same app, at `/admin`
- Postgres
- English and Simplified Chinese (`/en`, `/zh`)

## Run it locally

Needs Node 22+ and pnpm.

```bash
cp .env.example .env          # then set PAYLOAD_SECRET to a long random string
docker compose up -d          # starts Postgres on port 5432
pnpm install
pnpm seed                     # test accounts and sample camps (safe to re-run)
pnpm dev
```

### Test accounts (local only, from `pnpm seed`)

All use the password `camp2027!`:

| Email | Role |
| --- | --- |
| organizer@crfs.test | Organizer: full CMS access |
| leader@crfs.test | Leader: assigned to the sample camps |
| parent@crfs.test | Parent: cannot open the CMS |

With `DEV_AUTO_LOGIN=true` in `.env`, `pnpm dev` signs you into `/admin` as the organizer automatically
(set `DEV_AUTO_LOGIN_EMAIL` to test as someone else). This only works in `pnpm dev`, never in a production build.

- App: http://localhost:3000 (redirects to `/en` or `/zh` by browser language)
- CMS: http://localhost:3000/admin. The first account you create becomes an organizer.

## Sign-in

Parents never use passwords. They sign in at `/en/sign-in` with Google or a one-time email link
(15 minutes, single use). Both create the same Payload session as a password login, so `/admin`
and the public site share it. Only organizers and leaders can open `/admin`.

- **Email links locally:** without `RESEND_API_KEY`, the email is printed in the terminal and the
  link is also shown on the page.
- **Google:** set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (redirect URI
  `<NEXT_PUBLIC_SERVER_URL>/auth/google/callback`). The Google button is hidden until they are set.
- Code: `src/auth/`, `src/app/(frontend)/auth/`, `src/app/(frontend)/[locale]/sign-in/` and `account/`.

## What's here so far

| Area | Where |
| --- | --- |
| Seasons (one per summer) | `src/collections/Seasons.ts` |
| Camps (dates, ages, fee, capacity, leaders) | `src/collections/Camps.ts` |
| Users with roles: organizer, leader, parent | `src/collections/Users.ts`, `src/access/roles.ts` |
| Contact and donation details | `src/globals/SiteSettings.ts` |
| Public home page | `src/app/(frontend)/[locale]/page.tsx` |
| Interface text in both languages | `src/i18n/dictionaries.ts` |
| Brand colours | `src/app/(frontend)/styles.css` |
| Logos | `public/brand/` |

CMS content fields marked as localized can be written in both languages; Chinese falls back to English when empty.

## Putting it online

See [DEPLOY.md](DEPLOY.md): Docker image, Railway steps, sample data on a test site, and
why collection changes now need a migration (`pnpm payload migrate:create <name>`).

## Tests

GitHub runs these on every pull request and every push to main (`.github/workflows/ci.yml`):

- `pnpm typecheck`, `pnpm lint`
- `pnpm test:unit`: plain logic, no database (camp days and ages, sign-up checks, voting rules and ties,
  who can take roll call, the attendance spreadsheet). Files in `tests/unit/`.
- `pnpm test:int`: talks to the database (needs Postgres and `pnpm seed`): sign-in, sign-up, tickets,
  roll call and absence emails, voting, photo privacy, schedule emails, server actions and routes.
  Files in `tests/int/`; emails are captured, never sent, and every test account starts with `int-test-`.
- `pnpm test:coverage`: both of the above with coverage of the app's logic (everything except screens
  and the 3D star, which the browser tests cover). CI fails if lines, statements, functions or
  branches drop below 85%. The report is in `coverage/index.html`.
- `pnpm test:e2e`: Playwright in a browser against `pnpm dev` with the sample data (`pnpm seed` first).
  Three projects: `chromium` (desktop), and `iphone` and `android` for `tests/e2e/phone.e2e.spec.ts`,
  which walks the main pages and flows in English and Chinese on phone-sized screens and fails on
  sideways scrolling, cut-off menu links, script errors or tap targets that are too small. Its
  screenshots land in `test-results/` (and in the CI run's `playwright-report` download).
  Run only the phones with `pnpm test:e2e --project=iphone --project=android`.

`.github/workflows/live-phone-check.yml` runs the phone check's public pages against the live test site
after each production deploy, every morning, and on demand (Actions > Live site phone check > Run workflow).
Locally: `PHONE_BASE_URL=https://crfs-camp.vercel.app pnpm test:e2e --project=iphone --project=android`.

The iPhone run uses Chromium with an iPhone's screen, touch and user agent, not real Safari, so
check new screens on a real iPhone too.

## Scripts

- `pnpm dev`, `pnpm build`, `pnpm start`
- `pnpm seed` loads test accounts and sample data (refuses to run in production)
- `pnpm lint`
- `pnpm generate:types` after changing collections
- `pnpm test:int` (needs Postgres), `pnpm test:e2e`

## Next steps

See the plan doc: Google and magic-link sign-in for parents, sign-up with waiver and e-transfer payment, Build-A-Star, schedule, attendance, and photo albums.
