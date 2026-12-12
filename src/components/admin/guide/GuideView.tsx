import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter, SetStepNav } from '@payloadcms/ui'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { hasRole } from '@/access/roles'
import { loadGuide, type GuideLang } from '@/guide/load'

const labels = {
  en: { contents: 'On this page', top: 'Back to top', other: '中文' },
  zh: { contents: '本页内容', top: '回到顶部', other: 'English' },
}

/** The organizer how-to guide, inside the CMS at /admin/guide. Only organizers and leaders can open it. */
export default async function GuideView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, visibleEntities, locale, permissions } = initPageResult
  const { user, i18n, payload } = req
  if (!user) redirect('/admin/login?redirect=%2Fadmin%2Fguide')
  if (!hasRole(user, 'organizer', 'leader')) redirect('/admin/unauthorized')

  const asked = searchParams?.lang
  const lang: GuideLang = asked === 'zh' || asked === 'en' ? asked : i18n.language === 'zh' ? 'zh' : 'en'
  const guide = await loadGuide(lang)
  const t = labels[lang]
  const other: GuideLang = lang === 'en' ? 'zh' : 'en'

  return (
    <DefaultTemplate
      i18n={i18n}
      locale={locale}
      params={params}
      payload={payload}
      permissions={permissions}
      searchParams={searchParams}
      user={user}
      visibleEntities={visibleEntities}
    >
      <SetStepNav nav={[{ label: lang === 'zh' ? '组织者指南' : 'Organizer guide' }]} />
      <Gutter>
        <div className="crfs-guide" lang={lang === 'zh' ? 'zh-CN' : 'en'}>
          <header className="crfs-guide__head" id="top">
            <h1>{guide.title}</h1>
            <Link className="crfs-guide__lang" href={`/admin/guide?lang=${other}`} lang={other === 'zh' ? 'zh-CN' : 'en'}>
              {t.other}
            </Link>
          </header>
          <div className="crfs-guide__layout">
            <nav className="crfs-guide__toc" aria-label={t.contents}>
              <p>{t.contents}</p>
              <ol>
                {guide.toc.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`}>{s.text}</a>
                  </li>
                ))}
              </ol>
            </nav>
            <article className="crfs-guide__body">
              <div dangerouslySetInnerHTML={{ __html: guide.html }} />
              <p className="crfs-guide__top">
                <a href="#top">↑ {t.top}</a>
              </p>
            </article>
          </div>
        </div>
      </Gutter>
    </DefaultTemplate>
  )
}
