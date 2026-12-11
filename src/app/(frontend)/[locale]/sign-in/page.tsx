import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import React from 'react'

import { getCurrentUser } from '@/auth/currentUser'
import { googleEnabled } from '@/auth/google'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'

import { requestSignInLink } from './actions'
import { pageMeta } from '@/i18n/titles'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  return pageMeta(locale, 'signIn')
}


export const dynamic = 'force-dynamic'

type SearchParams = Promise<Record<string, string | undefined>>

export default async function SignInPage(props: {
  params: Promise<{ locale: string }>
  searchParams: SearchParams
}) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getDictionary(locale)
  const q = await props.searchParams

  if (await getCurrentUser()) redirect(`/${locale}/account`)

  const sent = q.sent === '1' && q.email
  const errorMessage =
    q.error === 'email'
      ? t.invalidEmail
      : q.error === 'link'
        ? t.linkError
        : q.error === 'google'
          ? t.googleError
          : null

  return (
    <>
      <SiteHeader locale={locale} path="/sign-in" />
      <main id="main" tabIndex={-1} className="auth">
        <div className="auth-panel">
          {sent ? (
            <>
              <h1>{t.linkSentTitle}</h1>
              <p className="auth-lead" role="status">
                {(q.throttled ? t.linkThrottled : t.linkSent).replace('{email}', q.email!)}
              </p>
              {q.dev && process.env.NODE_ENV === 'development' && (
                <div className="dev-note">
                  <p>{t.devLinkNote}</p>
                  <a href={q.dev}>{q.dev}</a>
                </div>
              )}
              <p>
                <Link href={`/${locale}/sign-in`}>{t.useDifferentEmail}</Link>
              </p>
            </>
          ) : (
            <>
              <h1>{t.signInTitle}</h1>
              <p className="auth-lead">{t.signInIntro}</p>

              {errorMessage && (
                <p className="form-error" role="alert">
                  {errorMessage}
                </p>
              )}

              {googleEnabled() && (
                <>
                  <a className="btn btn-google" href={`/auth/google?locale=${locale}`}>
                    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
                      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
                      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
                    </svg>
                    {t.continueWithGoogle}
                  </a>
                  <p className="auth-or">
                    <span>{t.or}</span>
                  </p>
                </>
              )}

              <form action={requestSignInLink} className="auth-form" noValidate>
                <input type="hidden" name="locale" value={locale} />
                <label htmlFor="email">{t.emailLabel}</label>
                <p id="email-hint" className="hint">
                  {t.emailHint}
                </p>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  required
                  defaultValue={q.email ?? ''}
                  aria-describedby="email-hint"
                  aria-invalid={q.error === 'email' ? true : undefined}
                />
                <button type="submit" className="btn btn-primary">
                  {t.sendLink}
                </button>
              </form>
            </>
          )}
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
