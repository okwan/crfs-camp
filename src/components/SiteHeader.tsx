import Image from 'next/image'
import Link from 'next/link'
import React from 'react'

import { hasRole } from '@/access/roles'
import { getCurrentUser } from '@/auth/currentUser'
import { localeLabels, locales, type Locale } from '@/i18n/config'
import { getAttendanceDictionary } from '@/i18n/attendance'
import { getDictionary } from '@/i18n/dictionaries'
import { getPromoDictionary } from '@/i18n/promo'
import { getScheduleDictionary } from '@/i18n/schedule'
import { getStarDictionary } from '@/i18n/star'

export async function SiteHeader({ locale, path = '' }: { locale: Locale; path?: string }) {
  const t = getDictionary(locale)
  const p = getPromoDictionary(locale)
  const user = await getCurrentUser()
  const links: [string, string][] = [
    ['/schedule', getScheduleDictionary(locale).nav],
    ['/star', getStarDictionary(locale).nav],
    ['/watch', p.watch],
    ['/photos', p.photos],
    ['/donate', p.donate],
  ]
  if (hasRole(user, 'organizer', 'leader'))
    links.push(['/attendance', getAttendanceDictionary(locale).title])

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
      <nav aria-label={p.mainNav} className={`mainnav${links.length > 5 ? ' mainnav-long' : ''}`}>
        {links.map(([href, label]) => {
          const current = path === href ? 'page' : path.startsWith(href + '/') ? 'true' : undefined
          return (
            <Link
              key={href}
              className="nav-link"
              href={`/${locale}${href}`}
              aria-current={current as 'page' | 'true' | undefined}
            >
              {label}
            </Link>
          )
        })}
      </nav>
      <div className="topbar-actions">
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
        <Link
          className="account-link"
          href={`/${locale}/${user ? 'account' : 'sign-in'}`}
          aria-current={path === '/account' ? 'page' : undefined}
        >
          {user ? t.myAccount : t.signIn}
        </Link>
      </div>
    </header>
  )
}
