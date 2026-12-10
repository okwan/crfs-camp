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
pnpm dev
```

- App: http://localhost:3000 (redirects to `/en` or `/zh` by browser language)
- CMS: http://localhost:3000/admin. The first account you create becomes an organizer.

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

## Scripts

- `pnpm dev`, `pnpm build`, `pnpm start`
- `pnpm lint`
- `pnpm generate:types` after changing collections
- `pnpm test:int` (needs Postgres), `pnpm test:e2e`

## Next steps

See the plan doc: Google and magic-link sign-in for parents, sign-up with waiver and e-transfer payment, Build-A-Star, schedule, attendance, and photo albums.
