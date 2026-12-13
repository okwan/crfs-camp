import { notFound, redirect } from 'next/navigation'
import React from 'react'

import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { SubmitOnceForm } from '@/components/SubmitOnceForm'
import { isLocale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { pageMeta } from '@/i18n/titles'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  return pageMeta(locale, 'checkEmail', { private: true })
}


export const dynamic = 'force-dynamic'

// Where the emailed link lands. The button posts the one-time token to /auth/verify.
export default async function CheckLinkPage(props: {
  params: Promise<{ locale: string }>
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getDictionary(locale)
  const { email, token } = await props.searchParams
  if (!email || !token) redirect(`/${locale}/sign-in?error=link`)

  return (
    <>
      <SiteHeader locale={locale} />
      <main id="main" tabIndex={-1} className="auth">
        <div className="auth-panel">
          <h1>{t.checkTitle}</h1>
          <p className="auth-lead">{t.checkIntro.replace('{email}', email)}</p>
          <SubmitOnceForm action="/auth/verify" method="post" className="auth-form">
            <input type="hidden" name="email" value={email} />
            <input type="hidden" name="token" value={token} />
            <input type="hidden" name="locale" value={locale} />
            <button type="submit" className="btn btn-primary" autoFocus>
              {t.checkButton}
            </button>
          </SubmitOnceForm>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
