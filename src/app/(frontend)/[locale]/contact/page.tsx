import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { getPromoDictionary } from '@/i18n/promo'
import config from '@/payload.config'

export const dynamic = 'force-dynamic'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await props.params
  return { title: isLocale(locale) ? getPromoDictionary(locale).contact : undefined }
}

export default async function ContactPage(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getPromoDictionary(locale)

  const payload = await getPayload({ config: await config })
  const { contact } = await payload.findGlobal({ slug: 'site-settings', locale })

  const rows = [
    contact?.campEmail && { label: t.campEmail, href: `mailto:${contact.campEmail}`, text: contact.campEmail },
    contact?.generalEmail && { label: t.generalEmail, href: `mailto:${contact.generalEmail}`, text: contact.generalEmail },
    contact?.phone && { label: t.phone, href: `tel:${contact.phone.replace(/[^\d+]/g, '')}`, text: contact.phone },
    contact?.website && { label: t.website, href: contact.website, text: contact.website.replace(/^https?:\/\//, '') },
  ].filter(Boolean) as { label: string; href: string; text: string }[]

  return (
    <>
      <SiteHeader locale={locale} path="/contact" />
      <main id="main" tabIndex={-1}>
        <section className="stage stage-compact" aria-labelledby="contact-heading">
          <div className="wrap">
            <h1 id="contact-heading">{t.contactTitle}</h1>
            <p className="intro">{t.contactIntro}</p>
          </div>
        </section>
        <div className="wrap promo-body">
          <ul className="contact-list">
            {rows.map((r) => (
              <li key={r.href}>
                <a href={r.href} className="contact-row">
                  <span className="contact-label">{r.label}</span>
                  <span className="contact-value">{r.text}</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="hint">{t.privacy}</p>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
