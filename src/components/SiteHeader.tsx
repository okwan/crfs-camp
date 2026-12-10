import Image from 'next/image'
import Link from 'next/link'
import React from 'react'

import { getCurrentUser } from '@/auth/currentUser'
import { localeLabels, locales, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { getScheduleDictionary } from '@/i18n/schedule'

export async function SiteHeader({ locale, path = '' }: { locale: Locale; path?: string }) {
  const t = getDictionary(locale)
  const user = await getCurrentUser()

  return (
    <header className="topbar">
      <Link href={`/${locale}`} className="brand">
        <Image
          src="/brand/crfs-logo-white-text.svg"
          alt="Christian Respite Family Service"
          width={200}
          height={52}
          priority
        />
      </Link>
      <div className="topbar-actions">
        <Link
          className="nav-link"
          href={`/${locale}/schedule`}
          aria-current={path === '/schedule' ? 'page' : undefined}
        >
          {getScheduleDictionary(locale).nav}
        </Link>
        <nav aria-label={t.language} className="lang">
          {locales.map((l) => (
            <Link
              key={l}
              href={`/${l}${path}`}
              lang={l === 'zh' ? 'zh-Hans' : 'en'}
              aria-current={l === locale ? 'page' : undefined}
            >
              <span className="lang-long">{localeLabels[l]}</span>
              <span className="lang-short" aria-hidden="true">
                {l === 'zh' ? '中文' : 'EN'}
              </span>
            </Link>
          ))}
        </nav>
        <Link className="account-link" href={`/${locale}/${user ? 'account' : 'sign-in'}`}>
          {user ? t.myAccount : t.signIn}
        </Link>
      </div>
    </header>
  )
}
