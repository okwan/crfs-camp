# Putting the site online

The site is one Node server (Next.js with Payload inside it), a Postgres database, and a
disk for uploaded photos. It runs from the `Dockerfile` in this repo, so any host that runs a
Docker image with a persistent disk works. These steps use [Railway](https://railway.com),
which reads `railway.json`.

## What the server needs

| Variable | What to set |
| --- | --- |
| `DATABASE_URL` | The Postgres connection string (on Railway: `${{Postgres.DATABASE_URL}}`) |
| `PAYLOAD_SECRET` | A long random string, e.g. `openssl rand -hex 32`. Never reuse the local one. |
| `NEXT_PUBLIC_SERVER_URL` | The site's public address, e.g. `https://crfs-camp-staging.up.railway.app` (no trailing slash) |
| `RESEND_API_KEY`, `EMAIL_FROM` | Sends sign-in links and camp emails. Without a verified domain, Resend only delivers to the Resend account owner's own address. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional Google sign-in. Add `<NEXT_PUBLIC_SERVER_URL>/auth/google/callback` as a redirect URI in Google Cloud, and add testers as test users while the app is in testing mode. |
| `ANTHROPIC_API_KEY` | Optional. Without it, Build-A-Star uses its built-in story maker. |
| `PHOTOS_DIR`, `MEDIA_DIR` | Already set in the image to `/data/photos` and `/data/media`. Mount the disk at `/data`. |

## Railway, step by step

1. Create a project and add **Postgres** (New, Database, PostgreSQL).
2. Add the app: New, GitHub repo, `okwan/crfs-camp`, branch `main`. Railway builds the `Dockerfile`.
3. On the app service, add a **volume** mounted at `/data`. Railway volumes belong to root, so also
   set the variable `RAILWAY_RUN_UID=0`, or uploads fail with "permission denied".
4. Under Settings, Networking, generate a domain. Put that address in `NEXT_PUBLIC_SERVER_URL`.
5. Set the other variables above, then deploy. On its first start the server creates all the
   database tables (it runs the migrations in `src/migrations`).
6. Open `<address>/admin`. The first account created there becomes an organizer.

Every push to `main` redeploys the site.

## Sample data on a test site (optional)

From a computer with the repo, point the seed at the hosted database. Use Railway's public
database address (Postgres service, Connect, Public network), not the internal one:

```bash
DATABASE_URL="<public database url>" PAYLOAD_DB_PUSH=false SEED_PASSWORD="<a private password>" pnpm seed
```

This adds the sample season, camps, schedules, families and test accounts (`organizer@crfs.test`,
`leader@crfs.test`, `parent@crfs.test` and the sample families), all with your `SEED_PASSWORD`.
The seed refuses a hosted database without both variables, because the default password is
public in this repo. Sample album photos are skipped there: upload a few in the CMS instead.
Never seed the real site once families use it: the seed replaces the 2027 season's camps.

## Changing collections after the site is live

Local `pnpm dev` updates the local database by itself. The hosted site does not: it only runs
migrations. After changing a collection or global, create one and commit it with the change:

```bash
pnpm payload migrate:create <short-name>
```

That writes a file into `src/migrations/` describing the difference since the last migration.
The hosted server runs it on its next start.

## Before the real launch

- Verify `crfsrichmond.ca` in Resend and set `EMAIL_FROM` to an address there.
- Publish the Google OAuth app (or keep magic links only).
- Real waiver text and e-transfer address in Sign-up settings, privacy notice.
- Point a real domain (such as `camp.crfsrichmond.ca`) at the host and update
  `NEXT_PUBLIC_SERVER_URL` and the Google redirect URI.
- Turn on the host's database backups.
