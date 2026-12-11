import type { Viewport } from 'next'
import { notFound } from 'next/navigation'
import React from 'react'

import { htmlLang, isLocale, locales } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import '../styles.css'

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }))
}

export async function generateMetadata(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) return {}
  const t = getDictionary(locale)
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'),
    title: { default: t.siteTitle, template: `%s · ${t.siteTitle}` },
    description: t.tagline,
    applicationName: t.siteTitle,
    alternates: { languages: { en: '/en', 'zh-Hans': '/zh' } },
    openGraph: { type: 'website', siteName: t.siteTitle, title: t.siteTitle, description: t.tagline, locale: locale === 'zh' ? 'zh_CN' : 'en_CA' },
    appleWebApp: { title: t.siteTitle, statusBarStyle: 'black-translucent' },
  }
}

export const viewport: Viewport = { themeColor: '#0b2f3a', colorScheme: 'light' }

export default async function LocaleLayout(props: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()

  return (
    <html lang={htmlLang[locale]} suppressHydrationWarning>
      <head>
        {/* Before first paint: skip the start-up screen for repeat visits and reduced motion. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(sessionStorage.getItem('crfs-intro-seen')||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.dataset.intro='skip'}catch(e){}`,
          }}
        />
      </head>
      <body>
        <a className="skip-link" href="#main">
          {locale === 'zh' ? '跳到正文' : 'Skip to main content'}
        </a>
        {props.children}
      </body>
    </html>
  )
}
