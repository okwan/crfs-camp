# Putting the site online

The site is one Node server (Next.js with Payload inside it), a Postgres database, and a
disk for uploaded photos. It runs from the `Dockerfile` in this repo, so any host that runs a
Docker image with a persistent disk works. These steps use [Railway](https://railway.com),
which reads `railway.json`.

The current test site is **https://crfs-camp.vercel.app** (Vercel + Supabase, below). The
old Render test service is suspended.

## What the server needs

| Variable | What to set |
| --- | --- |
| `DATABASE_URL` | The Postgres connection string (on Railway: `${{Postgres.DATABASE_URL}}`) |
| `PAYLOAD_SECRET` | A long random string, e.g. `openssl rand -hex 32`. Never reuse the local one. |
| `NEXT_PUBLIC_SERVER_URL` | The site's public address, e.g. `https://crfs-camp-staging.up.railway.app` (no trailing slash) |
| `RESEND_API_KEY`, `EMAIL_FROM` | Sends sign-in links and camp emails. Without a verified domain, Resend only delivers to the Resend account owner's own address. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional Google sign-in. Add `<NEXT_PUBLIC_SERVER_URL>/auth/google/callback` as a redirect URI in Google Cloud, and add testers as test users while the app is in testing mode. |
| `ORGANIZER_EMAILS` | Optional, comma-separated. These people become organizers the next time they sign in with Google or an email link, so nobody needs a password for `/admin`. |
| `CRON_SECRET` | Serverless hosts (Vercel) only: protects `/jobs/absence-emails`. |
| `ANTHROPIC_API_KEY` | Optional. Without it, Build-A-Star uses its built-in story maker. |
| `PHOTOS_DIR`, `MEDIA_DIR` | Already set in the image to `/data/photos` and `/data/media`. Mount the disk at `/data`. |
| `S3_BUCKET`, `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Instead of a disk: keep photos and images in S3-compatible storage (Supabase Storage, Cloudflare R2, AWS S3). Files are still served through the app, so private albums keep their access checks. |

## Vercel + Supabase (free, doesn't sleep)

`vercel.json` runs the database migrations before each build (`pnpm payload migrate && pnpm build`).
It also skips preview builds (pull requests and other branches) with `ignoreCommand`: only
`main` deploys. Previews would otherwise fail for lack of settings, or run migrations from an
unmerged branch against the live database. Pull requests are checked by GitHub Actions instead.

1. Import `okwan/crfs-camp` in Vercel (framework Next.js). Add the variables above, using
   Supabase's **Transaction pooler** string (port 6543) for `DATABASE_URL`, plus:
   - `CRON_SECRET`: a long random string. It guards `/jobs/absence-emails`.
   - `NEXT_PUBLIC_SERVER_URL`: the `https://….vercel.app` address.
   - The five `S3_…` variables (required): Vercel has no lasting disk, so without them photos
     and images would be lost. The site refuses uploads until `S3_BUCKET` is set. Supabase
     Storage: a **private** bucket (`camp-files`), and keys from Storage, Settings, *S3 access keys*.
   - Uploads through the site are capped at about 4.5 MB per file by Vercel. The family album
     shrinks phone photos before sending; in `/admin`, very large originals may need shrinking first.
2. Absence emails: Vercel has no long-running server, so instead of a 10-minute timer the app
   sends due emails after every roll-call tap, from Vercel's daily cron, and from any scheduler
   that calls `GET /jobs/absence-emails` with `Authorization: Bearer <CRON_SECRET>`. For a call
   every 5 minutes from Supabase (SQL editor):
   ```sql
   create extension if not exists pg_cron; create extension if not exists pg_net;
   select cron.schedule('absence-emails', '*/5 * * * *',
     $$select net.http_get('https://<site>/jobs/absence-emails',
       headers := '{"Authorization": "Bearer <CRON_SECRET>"}'::jsonb)$$);
   ```
3. Add `<address>/auth/google/callback` to the Google OAuth client and update the Branding links.

## Free setup: Render + Supabase

Costs nothing, for testing. Limits: the site sleeps after 15 minutes without visitors and takes
about a minute to wake; Supabase gives 500 MB of database and 1 GB of files (roughly 1,500 camp
photos) and pauses a project after a week with no activity (wake it from the Supabase dashboard).

1. **Supabase** (supabase.com, free plan): create a project in a US West region and save its database password.
   - **Database URL:** Connect, *Session pooler* string (works over IPv4), with the password filled in.
   - **Storage:** Storage, New bucket `camp-files`, **private**. Then Storage, Settings, *S3 access keys*:
     create a key, and note the endpoint (`https://<project>.storage.supabase.co/storage/v1/s3`) and region.
2. **Render** (render.com, free): New, Blueprint, connect GitHub and pick `okwan/crfs-camp`.
   It reads `render.yaml` and asks for the values above (`S3_BUCKET=camp-files`).
   `PAYLOAD_SECRET` is generated for you.
3. After the first deploy, copy the `https://….onrender.com` address into `NEXT_PUBLIC_SERVER_URL`
   and redeploy. Then open `<address>/admin`.

The seed (below) also uploads its sample album photos when the `S3_…` variables are set.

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
public in this repo. Sample album photos are skipped there unless the `S3_…` variables are set too.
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
