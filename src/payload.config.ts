import { postgresAdapter } from '@payloadcms/db-postgres'
import { resendAdapter } from '@payloadcms/email-resend'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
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
import { Videos } from './collections/Videos'
import { Contests } from './collections/Contests'
import { Stars } from './collections/Stars'
import { Votes } from './collections/Votes'
import { Seasons } from './collections/Seasons'
import { Users } from './collections/Users'
import { SignupSettings } from './globals/SignupSettings'
import { SiteSettings } from './globals/SiteSettings'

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
      beforeDashboard: ['/components/admin/Welcome'],
    },
  },
  collections: [Registrations, Campers, Attendance, Seasons, Camps, Updates, Photos, Performers, Videos, Stars, Votes, Contests, Media, Users],
  globals: [SignupSettings, SiteSettings],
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
  }),
  sharp,
  plugins: [],
})
