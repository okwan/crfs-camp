import { postgresAdapter } from '@payloadcms/db-postgres'
import { resendAdapter } from '@payloadcms/email-resend'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { s3Storage } from '@payloadcms/storage-s3'
import { en } from '@payloadcms/translations/languages/en'
import { zh } from '@payloadcms/translations/languages/zh'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Campers } from './collections/Campers'
import { Camps } from './collections/Camps'
import { Media } from './collections/Media'
import { Registrations } from './collections/Registrations'
import { Updates } from './collections/Updates'
import { Attendance } from './collections/Attendance'
import { Photos } from './collections/Photos'
import { Performers } from './collections/Performers'
import { Sponsors } from './collections/Sponsors'
import { Videos } from './collections/Videos'
import { Contests } from './collections/Contests'
import { DailyUnlocks } from './collections/DailyUnlocks'
import { StarPictures } from './collections/StarPictures'
import { Stars } from './collections/Stars'
import { Votes } from './collections/Votes'
import { Seasons } from './collections/Seasons'
import { Users } from './collections/Users'
import { migrations } from './migrations'
import { SignupSettings } from './globals/SignupSettings'
import { SiteSettings } from './globals/SiteSettings'
import { SponsorPage } from './globals/SponsorPage'
import { guideImagesEndpoint } from './guide/imagesEndpoint'
import { localizeCollection, localizeGlobal } from './admin/localizeAdmin'

// Local testing only: with DEV_AUTO_LOGIN=true in .env, `pnpm dev` signs you into
// the CMS as the seeded organizer (see src/scripts/seed.ts). Never active in production.
const devAutoLogin =
  process.env.NODE_ENV === 'development' && process.env.DEV_AUTO_LOGIN === 'true'
    ? { email: process.env.DEV_AUTO_LOGIN_EMAIL || 'organizer@crfs.test' }
    : false

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    // No Gravatar: it would send organizers' email hashes to a third party.
    avatar: 'default',
    user: Users.slug,
    autoLogin: devAutoLogin,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    meta: {
      titleSuffix: ' · CRFS Camp',
    },
    components: {
      graphics: { Logo: '/components/admin/Logo', Icon: '/components/admin/Icon' },
      afterNavLinks: ['/components/admin/guide/GuideNavLink'],
      // "Sign in with Google" (a pop-up) above the email and password form at /admin/login.
      beforeLogin: ['/components/admin/login/GoogleSignIn'],
      views: {
        // The organizer how-to guide (src/guide), at /admin/guide.
        // The home page: what needs doing, this season's camps and one-click actions.
        dashboard: { Component: '/components/admin/dashboard/Dashboard' },
        guide: { Component: '/components/admin/guide/GuideView', path: '/guide' },
      },
    },
  },
  endpoints: [guideImagesEndpoint],
  // Menu order: what organizers use most comes first.
  collections: [Registrations, Campers, Seasons, Camps, Updates, Photos, Stars, Contests, DailyUnlocks, Votes, Performers, Videos, Sponsors, Users, Media, Attendance, StarPictures].map(
    // Every label and help line in English and Chinese (src/admin/zh.ts).
    localizeCollection,
  ),
  globals: [SignupSettings, SiteSettings, SponsorPage].map(localizeGlobal),
  // Content is written in English and Simplified Chinese.
  localization: {
    locales: [
      { code: 'en', label: 'English' },
      { code: 'zh', label: '简体中文' },
    ],
    defaultLocale: 'en',
    fallback: true,
  },
  // The CMS itself can be used in English or Chinese.
  i18n: {
    supportedLanguages: { en, zh },
    fallbackLanguage: 'en',
    // The content-language switch at the top right, in plainer words than "Locale".
    translations: { en: { general: { locale: 'Writing in' } }, zh: { general: { locale: '编辑语言' } } },
  },
  // Without RESEND_API_KEY, emails (such as sign-in links) are printed to the server console.
  email: process.env.RESEND_API_KEY
    ? resendAdapter({
        apiKey: process.env.RESEND_API_KEY,
        defaultFromAddress: process.env.EMAIL_FROM || 'camp@crfsrichmond.ca',
        defaultFromName: 'CRFS Summer Camps',
      })
    : undefined,
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL || '',
    },
    // Local dev changes the database to match the collections automatically ("push").
    // A hosted site never does: it runs the migrations in src/migrations when it starts
    // (the Docker image sets RUN_MIGRATIONS_ON_START=true). Not for a local `pnpm start`
    // on a database that dev mode built, which migrations would clash with.
    // Set PAYLOAD_DB_PUSH=false when running a script (such as the seed) against a hosted database.
    push: process.env.PAYLOAD_DB_PUSH !== 'false',
    prodMigrations: process.env.RUN_MIGRATIONS_ON_START === 'true' ? migrations : undefined,
  }),
  sharp,
  plugins: [
    // Hosted site without a disk (such as a free tier): keep photos and images in
    // S3-compatible storage (Supabase Storage, Cloudflare R2, AWS S3) when S3_BUCKET is set.
    // Files are still served through the app, so private albums keep their access checks.
    s3Storage({
      enabled: Boolean(process.env.S3_BUCKET),
      // Same database columns with or without storage, so migrations match every setup.
      alwaysInsertFields: true,
      collections: {
        photos: { prefix: 'photos' },
        media: { prefix: 'media' },
      },
      bucket: process.env.S3_BUCKET || '',
      config: {
        endpoint: process.env.S3_ENDPOINT || undefined,
        region: process.env.S3_REGION || 'auto',
        forcePathStyle: true,
        credentials: {
          accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
          secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
        },
      },
    }),
  ],
})
