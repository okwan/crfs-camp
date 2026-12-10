import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import React from 'react'

import { getCurrentUser } from '@/auth/currentUser'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'

export const dynamic = 'force-dynamic'

export default async function AccountPage(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getDictionary(locale)

  const user = await getCurrentUser()
  if (!user) redirect(`/${locale}/sign-in`)

  const firstName = user.name?.trim().split(' ')[0]
  const isStaff = user.role === 'organizer' || user.role === 'leader'

  return (
    <>
      <SiteHeader locale={locale} path="/account" />
      <main className="account wrap">
        <h1>{firstName ? t.accountTitle.replace('{name}', firstName) : t.accountWelcome}</h1>
        <p className="auth-lead">{t.accountIntro.replace('{email}', user.email)}</p>

        <section className="campers" aria-labelledby="campers-heading">
          <h2 id="campers-heading">{t.campersTitle}</h2>
          <p>{t.campersEmpty}</p>
        </section>

        {isStaff && (
          <p className="staff-note">
            {t.staffNote} <Link href="/admin">{t.openCms}</Link>
          </p>
        )}

        <form action="/auth/sign-out" method="post">
          <input type="hidden" name="locale" value={locale} />
          <button type="submit" className="btn btn-quiet">
            {t.signOut}
          </button>
        </form>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
