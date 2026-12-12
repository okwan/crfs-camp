import { notFound } from 'next/navigation'
import React from 'react'

import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { getLegalDictionary } from '@/i18n/legal'

export async function LegalPage({ locale, kind }: { locale: string; kind: 'privacy' | 'terms' }) {
  if (!isLocale(locale)) notFound()
  const page = getLegalDictionary(locale)[kind]
  return (
    <>
      <SiteHeader locale={locale} path={`/${kind}`} />
      <main id="main" tabIndex={-1}>
        <section className="stage stage-compact" aria-labelledby="legal-heading">
          <div className="wrap">
            <h1 id="legal-heading">{page.title}</h1>
            <p className="intro">{page.intro}</p>
          </div>
        </section>
        <div className="wrap promo-body legal-body">
          <p className="hint">
            {page.draftNote} {page.updated}
          </p>
          {page.sections.map((s) => (
            <section key={s.heading}>
              <h2>{s.heading}</h2>
              {s.body.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </section>
          ))}
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
