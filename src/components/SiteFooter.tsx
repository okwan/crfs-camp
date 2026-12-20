import Image from 'next/image'
import Link from 'next/link'
import React from 'react'

import type { Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { getLegalDictionary } from '@/i18n/legal'
import { getPromoDictionary } from '@/i18n/promo'
import { getScheduleDictionary } from '@/i18n/schedule'
import { getSponsorDictionary } from '@/i18n/sponsor'
import { getStarDictionary } from '@/i18n/star'

export function SiteFooter({ locale }: { locale: Locale }) {
  const t = getDictionary(locale)
  const p = getPromoDictionary(locale)
  const links = [
    ['/schedule', getScheduleDictionary(locale).nav],
    ['/star', getStarDictionary(locale).nav],
    ['/watch', p.watch],
    ['/photos', p.photos],
    ['/donate', p.donate],
    ['/sponsor', getSponsorDictionary(locale).nav],
    ['/contact', p.contact],
  ]
  return (
    <footer className="footer">
      <div className="wrap footer-inner">
        <nav aria-label={p.footerNav} className="footer-nav">
          {links.map(([href, label]) => (
            <Link key={href} href={`/${locale}${href}`}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="footer-brand">
          <Image src="/brand/crfs-logo-dark-text.svg" alt="" width={160} height={42} />
          <p>{t.footer}</p>
          <p className="footer-legal">
            <Link href={`/${locale}/privacy`}>{getLegalDictionary(locale).privacyLink}</Link>
            <Link href={`/${locale}/terms`}>{getLegalDictionary(locale).termsLink}</Link>
          </p>
        </div>
      </div>
    </footer>
  )
}
