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
  return { title: t.siteTitle, description: t.tagline }
}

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
      <body>{props.children}</body>
    </html>
  )
}
