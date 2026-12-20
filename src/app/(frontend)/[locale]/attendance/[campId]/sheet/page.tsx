import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { campDates, canTakeAttendance, getRoster, pickDate } from '@/attendance/server'
import { getCurrentUser } from '@/auth/currentUser'
import { PageHead } from '@/components/PageHead'
import { SiteHeader } from '@/components/SiteHeader'
import { isLocale } from '@/i18n/config'
import { getAttendanceDictionary } from '@/i18n/attendance'
import { fill } from '@/i18n/signup'
import { pageMeta } from '@/i18n/titles'
import config from '@/payload.config'
import { formatDate } from '@/signup/dates'

import { PrintButton } from './PrintButton'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  return pageMeta(locale, 'attendance', { private: true })
}

export const dynamic = 'force-dynamic'

/** Blank lines at the bottom of each sheet, for a child added on the day. */
const SPARE_ROWS = 3

/**
 * The paper sign-in and sign-out sheet for one camp day (or every day, one page each), to print
 * and keep at the front desk. Parents write the time, print their name and sign: the signed paper
 * is the record that they were really there. Headings are in English and Chinese on paper, so
 * every family can read it whichever language the leader printed it in.
 */
export default async function SignInSheetPage(props: {
  params: Promise<{ locale: string; campId: string }>
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const { locale, campId } = await props.params
  if (!isLocale(locale)) notFound()
  const t = getAttendanceDictionary(locale)

  const user = await getCurrentUser()
  if (!user) redirect(`/${locale}/sign-in`)

  const payload = await getPayload({ config: await config })
  const camp = await payload
    .findByID({ collection: 'camps', id: Number(campId), depth: 0, locale, overrideAccess: true })
    .catch(() => null)
  if (!camp) notFound()
  if (!canTakeAttendance(user, camp)) redirect(`/${locale}/attendance`)

  const dates = campDates(camp)
  const { date: asked } = await props.searchParams
  const all = asked === 'all'
  const date = pickDate(dates, asked)
  const days = all ? dates : dates.filter((d) => d.date === date)
  // Only names go on paper: it sits on a table every family walks past.
  const names = (await getRoster(payload, camp, days[0].date)).map((r) => r.name)
  const rows = [...names, ...Array<string>(SPARE_ROWS).fill('')]
  const base = `/${locale}/attendance/${camp.id}`

  return (
    <>
      <SiteHeader locale={locale} path={`/attendance/${camp.id}`} />
      <main id="main" tabIndex={-1} className="signsheet">
        <PageHead
          className="signsheet-head"
          back={{ href: `${base}?date=${date}`, label: camp.name }}
          title={t.sheetTitle}
          sub={t.sheetHelp}
        />
        <div className="wrap signsheet-tools">
          <nav className="signsheet-choice" aria-label={t.sheetTitle}>
            <Link href={`${base}/sheet?date=${date}`} aria-current={all ? undefined : 'page'} replace>
              {t.sheetThisDay}
            </Link>
            <Link href={`${base}/sheet?date=all`} aria-current={all ? 'page' : undefined} replace>
              {t.sheetAllDays}
            </Link>
          </nav>
          <PrintButton label={t.sheetPrint} />
        </div>

        <div className="signsheet-pages">
          {days.map((d) => {
            const when = `${d.date}T19:00:00.000Z`
            return (
              <section key={d.date} className="signsheet-page" aria-label={formatDate(when, locale, { weekday: 'long' })}>
                <header className="signsheet-top">
                  <div>
                    <p className="signsheet-org">CRFS Summer Camps · Sign-in / sign-out sheet · 签到 / 签退表</p>
                    <h2>{camp.name}</h2>
                  </div>
                  <p className="signsheet-day">
                    <strong>
                      {fill(t.day, { n: d.day })} · {formatDate(when, locale, { weekday: 'long', year: 'numeric' })}
                    </strong>
                    <span>Leader on duty / 当值领袖: ____________________</span>
                  </p>
                </header>
                <table className="signsheet-table">
                  <colgroup>
                    <col className="c-name" />
                    <col className="c-time" />
                    <col className="c-adult" />
                    <col className="c-sign" />
                    <col className="c-time" />
                    <col className="c-adult" />
                    <col className="c-sign" />
                    <col className="c-staff" />
                  </colgroup>
                  <thead>
                    <tr>
                      <th rowSpan={2} scope="col">
                        Camper
                        <br />
                        营员
                      </th>
                      <th colSpan={3} scope="colgroup">Drop-off · 送达</th>
                      <th colSpan={3} scope="colgroup">Pick-up · 接走</th>
                      <th rowSpan={2} scope="col">
                        Staff
                        <br />
                        工作人员
                      </th>
                    </tr>
                    <tr>
                      <th scope="col">Time 时间</th>
                      <th scope="col">
                        Parent / guardian (print)
                        <br />
                        家长正楷姓名
                      </th>
                      <th scope="col">Signature 签名</th>
                      <th scope="col">Time 时间</th>
                      <th scope="col">
                        Parent / guardian (print)
                        <br />
                        家长正楷姓名
                      </th>
                      <th scope="col">Signature 签名</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((name, i) => (
                      <tr key={i}>
                        <th scope="row">{name}</th>
                        <td />
                        <td />
                        <td />
                        <td />
                        <td />
                        <td />
                        <td />
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="signsheet-foot">
                  Parents and guardians: please write the time, print your name and sign each time you drop off or pick
                  up your child. 家长或监护人：每次送孩子和接孩子时，请写下时间、正楷姓名并签名。
                </p>
              </section>
            )
          })}
        </div>
      </main>
    </>
  )
}
