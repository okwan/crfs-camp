import { Google } from 'arctic'

export const googleEnabled = () =>
  Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)

export const siteOrigin = () =>
  (
    process.env.NEXT_PUBLIC_SERVER_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
    'http://localhost:3000'
  ).replace(/\/$/, '')

export const googleClient = () =>
  new Google(
    process.env.GOOGLE_CLIENT_ID!,
    process.env.GOOGLE_CLIENT_SECRET!,
    `${siteOrigin()}/auth/google/callback`,
  )

export const GOOGLE_COOKIES = {
  state: 'crfs-google-state',
  verifier: 'crfs-google-verifier',
  locale: 'crfs-google-locale',
  /** 'admin' when the sign-in started on the CMS login page (/admin/login). */
  next: 'crfs-google-next',
  /** '1' when the sign-in runs in a small pop-up window that should close itself. */
  popup: 'crfs-google-popup',
}

/** Pop-up and CMS page talk over this channel (same site only), since Google cuts window.opener. */
export const GOOGLE_POPUP_CHANNEL = 'crfs-google-signin'

