import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { CopyButton } from '@/components/CopyButton'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { getPromoDictionary } from '@/i18n/promo'
import config from '@/payload.config'

export const dynamic = 'force-dynamic'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await props.params
  return { title: isLocale(locale) ? getPromoDictionary(locale).donate : undefined }
}

export default async function DonatePage(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getPromoDictionary(locale)

  const payload = await getPayload({ config: await config })
  const { donate, contact } = await payload.findGlobal({ slug: 'site-settings', locale })
  const nothing = !donate?.donationUrl && !donate?.eTransferEmail && !donate?.cashChequeNote

  return (
    <>
      <SiteHeader locale={locale} path="/donate" />
      <main id="main" tabIndex={-1}>
        <section className="stage stage-compact" aria-labelledby="donate-heading">
          <div className="wrap">
            <h1 id="donate-heading">{t.donateTitle}</h1>
            <p className="intro">{t.donateIntro}</p>
          </div>
        </section>
        <div className="wrap promo-body">
          {nothing ? (
            <p className="lead">
              {t.donateNotSet}{' '}
              {contact?.campEmail && <a href={`mailto:${contact.campEmail}`}>{contact.campEmail}</a>}
            </p>
          ) : (
            <ul className="give-ways">
              {donate?.donationUrl && (
                <li className="give give-main">
                  <h2>{t.onlineTitle}</h2>
                  <p>{t.onlineBody}</p>
                  <p className="give-receipt">{t.taxReceipt}</p>
                  <a className="cta" href={donate.donationUrl} target="_blank" rel="noopener noreferrer">
                    {t.onlineButton}
                  </a>
                </li>
              )}
              {donate?.eTransferEmail && (
                <li className="give">
                  <h2>{t.etransferTitle}</h2>
                  <p>{t.etransferBody}</p>
                  <p className="give-address">
                    <span className="mono">{donate.eTransferEmail}</span>
                    <CopyButton value={donate.eTransferEmail} label={t.copy} done={t.copied} />
                  </p>
                </li>
              )}
              {donate?.cashChequeNote && (
                <li className="give">
                  <h2>{t.cashTitle}</h2>
                  <p>{donate.cashChequeNote}</p>
                </li>
              )}
            </ul>
          )}
          <p className="give-sponsor">
            {t.donateSponsor} <Link href={`/${locale}/sponsor`}>{t.donateSponsorLink}</Link>
          </p>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
