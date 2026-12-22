import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { todayLocal } from '@/attendance/server'
import { getCurrentUser } from '@/auth/currentUser'
import { PageHead } from '@/components/PageHead'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { getProfileDictionary } from '@/i18n/profile'
import { fill } from '@/i18n/signup'
import { getStarDictionary } from '@/i18n/star'
import { pageMeta } from '@/i18n/titles'
import config from '@/payload.config'
import { formatDate, formatTime } from '@/signup/dates'
import { KidThumb } from '@/star/KidThumb'
import { FUN_FACTS, MOVES, labelOf } from '@/star/options'
import { dailyReport, familyCamper, getUnlockDays, lockedLabels, profileLook } from '@/star/profile'
import { PlayButton } from '@/star/play/PlayButton'
import { collection } from '@/star/unlocks'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  return pageMeta(locale, 'profile', { private: true })
}

export const dynamic = 'force-dynamic'

/** A child's own star, what they've collected, and the day's report, for their family. */
export default async function KidProfilePage(props: {
  params: Promise<{ locale: string; id: string }>
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const { locale, id } = await props.params
  if (!isLocale(locale)) notFound()
  const user = await getCurrentUser()
  if (!user) redirect(`/${locale}/sign-in`)

  const payload = await getPayload({ config: await config })
  const camper = await familyCamper(payload, user, id)
  if (!camper) notFound()
  const p = getProfileDictionary(locale)
  const t = getStarDictionary(locale)
  const { day } = await props.searchParams

  const today = todayLocal()
  const unlockDays = await getUnlockDays(payload)
  const report = await dailyReport(payload, user, camper, { day, locale, today, unlockDays })
  const look = profileLook(camper)
  const name = look.creatorName
  const got = collection(unlockDays, today)
  const href = `/${locale}/account/kids/${camper.id}`
  // Camp dates are plain days; noon in Vancouver reads as the same day in every format.
  const dayText = (d: string, opts: Intl.DateTimeFormatOptions = {}) =>
    formatDate(`${d}T19:00:00.000Z`, locale, { weekday: 'long', ...opts })

  const at = report.days.indexOf(report.date)
  const prev = at > 0 ? report.days[at - 1] : null
  const next = at >= 0 && at < report.days.length - 1 ? report.days[at + 1] : null
  const status =
    report.attendance === 'present'
      ? { text: p.here, tone: 'ok' }
      : report.attendance === 'late'
        ? { text: p.late, tone: 'warn' }
        : report.attendance === 'absent'
          ? { text: p.away, tone: 'away' }
          : { text: p.notMarked, tone: 'none' }

  return (
    <>
      <SiteHeader locale={locale} path="/account" />
      <main id="main" tabIndex={-1} className="profile-page">
        <PageHead back={{ href: `/${locale}/account`, label: p.back }} title={fill(p.title, { name })} sub={p.privateNote} overlap />
        <div className="profile wrap">
          <section className="profile-card" aria-label={fill(p.title, { name })}>
            <div className="profile-photo">
              <KidThumb look={look} crop="full" px={480} title={fill(p.title, { name })} />
            </div>
            <div className="profile-info">
              <h2>{name}</h2>
              <p className="profile-facts">
                {labelOf(FUN_FACTS, look.funFact, locale)} · {labelOf(MOVES, look.move, locale)}
              </p>
              <div className="profile-actions">
                {camper.avatar && (
                  <PlayButton
                    className="btn btn-primary btn-inline"
                    label={fill(t.playNamed, { name })}
                    look={look}
                    name={name}
                    locale={locale}
                    t={t}
                    locked={lockedLabels(camper, unlockDays, today, locale, p.locked)}
                  />
                )}
                <Link className={`btn ${camper.avatar ? 'btn-quiet' : 'btn-primary'} btn-inline`} href={`${href}/edit`}>
                  {fill(camper.avatar ? p.editStar : p.makeStar, { name })}
                </Link>
              </div>
              {got.total > 0 && (
                <div className="profile-collection">
                  <h3>{p.collectionTitle}</h3>
                  <div
                    className="profile-meter"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={got.total}
                    aria-valuenow={got.open.length}
                    aria-label={p.collectionTitle}
                  >
                    <span style={{ width: `${(got.open.length / got.total) * 100}%` }} />
                  </div>
                  <p className="hint">
                    {fill(p.collected, { n: got.open.length, total: got.total })}
                    {' · '}
                    {got.next ? fill(p.nextUnlock, { n: got.nextCount, date: dayText(got.next, { weekday: undefined }) }) : p.allUnlocked}
                  </p>
                </div>
              )}
            </div>
          </section>

          <section className="report" aria-labelledby="report-heading">
            <div className="report-head">
              <div>
                <h2 id="report-heading">{p.reportTitle}</h2>
                <p className="report-date">
                  {report.when === 'today'
                    ? fill(p.reportToday, { date: dayText(report.date) })
                    : report.when === 'future'
                      ? fill(p.reportComingUp, { date: dayText(report.date) })
                      : dayText(report.date)}
                </p>
              </div>
              {report.days.length > 1 && (
                <nav className="report-nav" aria-label={p.reportTitle}>
                  {prev ? (
                    <Link href={`${href}?day=${prev}`} aria-label={p.prevDay} rel="prev">
                      ‹
                    </Link>
                  ) : (
                    <span aria-hidden="true">‹</span>
                  )}
                  {next ? (
                    <Link href={`${href}?day=${next}`} aria-label={p.nextDay} rel="next">
                      ›
                    </Link>
                  ) : (
                    <span aria-hidden="true">›</span>
                  )}
                </nav>
              )}
            </div>

            {report.days.length === 0 ? (
              <p className="report-empty">{fill(p.noCamp, { name })}</p>
            ) : (
              report.camp && (
                <>
                  <p className="report-camp">
                    {fill(p.dayOf, { n: report.camp.day, camp: report.camp.name })}
                    {report.camp.theme ? ` · ${report.camp.theme}` : ''}
                  </p>
                  {report.when !== 'future' && <p className={`report-status tone-${status.tone}`}>{status.text}</p>}
                  <h3>{report.when === 'future' ? p.whatsPlanned : p.whatWeDid}</h3>
                  {report.activities.length ? (
                    <ol className="report-plan">
                      {report.activities.map((a, i) => (
                        <li key={i}>
                          <span className="report-time">{formatTime(a.start, locale)}</span>
                          <span>
                            {a.activity}
                            {a.place && <span className="hint"> · {a.place}</span>}
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="hint">{p.noPlan}</p>
                  )}
                </>
              )
            )}

            {report.messages.length > 0 && (
              <div className="report-note">
                <h3>{p.fromLeaders}</h3>
                {report.messages.map((m, i) => (
                  <p key={i}>{m}</p>
                ))}
              </div>
            )}

            {report.when !== 'future' && report.days.length > 0 && (
              <div className="report-unlocks">
                <h3>{p.newToday}</h3>
                {report.unlocks.length ? (
                  <ul>
                    {report.unlocks.map((u) => (
                      <li key={u.value}>
                        {u.key === 'move' ? (
                          <span className="report-move" aria-hidden="true">
                            ♪
                          </span>
                        ) : (
                          <KidThumb
                            look={{ ...look, [u.key]: u.id }}
                            crop={u.key === 'eyes' || u.key === 'mouth' ? 'face' : u.key === 'accessory' ? 'extra' : 'full'}
                            px={200}
                          />
                        )}
                        <span>
                          <span className="hint">{u.group[locale]}</span>
                          <br />
                          {u.label[locale]}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="hint">{p.newTodayNone}</p>
                )}
              </div>
            )}

            {report.photos > 0 && (
              <p className="report-photos">
                <Link href={`/${locale}/photos`}>
                  {report.photos === 1 ? p.photoToday : fill(p.photosToday, { n: report.photos })}
                </Link>
              </p>
            )}
          </section>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}
