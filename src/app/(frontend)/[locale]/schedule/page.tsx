import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { UpdatesList } from '@/components/UpdatesList'
import { isLocale } from '@/i18n/config'
import { getScheduleDictionary } from '@/i18n/schedule'
import { fill } from '@/i18n/signup'
import config from '@/payload.config'
import { campDay, formatDate, formatRange, formatTime } from '@/signup/dates'
import { getPublishedSeason } from '@/signup/server'

export const dynamic = 'force-dynamic'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await props.params
  return { title: isLocale(locale) ? getScheduleDictionary(locale).title : undefined }
}

export default async function SchedulePage(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getScheduleDictionary(locale)

  const payload = await getPayload({ config: await config })
  const season = await getPublishedSeason(payload, locale)
  const [camps, updates] = season
    ? await Promise.all([
        payload.find({
          collection: 'camps',
          where: { season: { equals: season.id } },
          sort: 'startDate',
          limit: 50,
          depth: 0,
          locale,
        }),
        payload.find({
          collection: 'updates',
          where: { season: { equals: season.id } },
          sort: '-createdAt',
          limit: 10,
          depth: 1,
          locale,
        }),
      ])
    : [null, null]

  return (
    <>
      <SiteHeader locale={locale} path="/schedule" />
      <main id="main" tabIndex={-1} className="schedule-page">
        <section className="stage stage-compact" aria-labelledby="schedule-heading">
          <div className="wrap">
            <h1 id="schedule-heading">{t.title}</h1>
            <p className="intro">{t.intro}</p>
            {camps && camps.docs.length > 1 && (
              <nav className="camp-jump" aria-label={t.title}>
                {camps.docs.map((c) => (
                  <a key={c.id} href={`#camp-${c.id}`}>
                    {c.name}
                  </a>
                ))}
              </nav>
            )}
          </div>
        </section>

        <div className="wrap schedule-body">
          {!season ? (
            <p className="lead">{t.noSeason}</p>
          ) : (
            <>
              <section className="updates" aria-labelledby="updates-heading">
                <h2 id="updates-heading">{t.updates}</h2>
                {updates && updates.docs.length > 0 ? (
                  <UpdatesList updates={updates.docs} locale={locale} showCamps />
                ) : (
                  <p className="hint">{t.noUpdates}</p>
                )}
              </section>

              {camps?.docs.map((camp) => {
                const days = [...(camp.schedule ?? [])].sort((a, b) => a.day - b.day)
                return (
                  <section
                    key={camp.id}
                    id={`camp-${camp.id}`}
                    className="camp-schedule"
                    aria-labelledby={`camp-${camp.id}-name`}
                  >
                    <header className="camp-schedule-head">
                      <h2 id={`camp-${camp.id}-name`}>{camp.name}</h2>
                      <p>
                        {formatRange(camp.startDate, camp.endDate, locale)}
                        {camp.location ? ` · ${camp.location}` : ''}
                      </p>
                    </header>
                    {days.length === 0 ? (
                      <p className="hint">{t.comingSoon}</p>
                    ) : (
                      <ol className="days">
                        {days.map((d) => (
                          <li key={d.id ?? d.day} className="day">
                            <h3 className="day-head">
                              <span className="day-num">{fill(t.day, { n: d.day })}</span>
                              <span className="day-date">
                                {formatDate(campDay(camp.startDate, d.day), locale, { weekday: 'long' })}
                              </span>
                              {d.theme && <span className="day-theme">{d.theme}</span>}
                            </h3>
                            {d.items && d.items.length > 0 && (
                              <table className="day-items">
                                <thead className="visually-hidden">
                                  <tr>
                                    <th scope="col">{t.time}</th>
                                    <th scope="col">{t.activity}</th>
                                    <th scope="col">{t.place}</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {d.items.map((item) => (
                                    <tr key={item.id ?? `${item.start}-${item.activity}`}>
                                      <td className="item-time">
                                        <time>{formatTime(item.start, locale)}</time>
                                        {item.end && (
                                          <>
                                            {' – '}
                                            <time>{formatTime(item.end, locale)}</time>
                                          </>
                                        )}
                                      </td>
                                      <td className="item-activity">{item.activity}</td>
                                      <td className="item-place">{item.place}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                          </li>
                        ))}
                      </ol>
                    )}
                  </section>
                )
              })}
            </>
          )}
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
