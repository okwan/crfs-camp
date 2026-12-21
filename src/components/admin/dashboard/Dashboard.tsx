import { Gutter, SetStepNav } from '@payloadcms/ui'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { hasRole } from '@/access/roles'
import { adminOverview, fullness } from '@/admin/overview'
import { adminText } from '@/admin/text'
import type { User } from '@/payload-types'
import { formatRange } from '@/signup/dates'

/**
 * The CMS home page, built around what organizers do: what needs them now, this season's camps
 * with their numbers, one-click actions, then everything else in plain words.
 */
export default async function Dashboard({ initPageResult }: AdminViewServerProps) {
  const { req } = initPageResult
  const { user, i18n, payload } = req
  if (!user) redirect('/admin/login')
  const lang = i18n.language === 'zh' ? 'zh' : 'en'
  const t = adminText(lang).home
  const organizer = hasRole(user, 'organizer')
  const o = await adminOverview(payload, user as User, lang)
  const first = String(user.name ?? '').split(' ')[0]

  const todo = organizer
    ? [
        {
          href: '/admin/collections/registrations?where[status][equals]=awaiting_payment',
          n: o.waitingTotal,
          label: t.waiting(o.waitingTotal),
          done: t.waitingDone,
        },
        {
          href: '/admin/collections/registrations?where[status][equals]=cancelled&where[paidAt][exists]=true&where[refundedAt][exists]=false',
          n: o.refundsDue,
          label: t.refunds(o.refundsDue),
          done: t.refundsDone,
        },
        {
          href: '/admin/collections/stars?where[status][equals]=submitted',
          n: o.starsToApprove,
          label: t.stars(o.starsToApprove),
          done: t.starsDone,
        },
      ]
    : []

  const actions = [
    organizer && { href: '/admin/collections/updates/create', label: t.postUpdate },
    { href: '/admin/collections/photos', label: t.addPhotos },
    { href: `/${lang}/attendance`, label: t.attendance },
    organizer && { href: '/admin/collections/camps/create', label: t.addCamp },
  ].filter(Boolean) as { href: string; label: string }[]

  const more = organizer
    ? [
        {
          title: t.groupSignups,
          links: [
            ['/admin/collections/registrations', t.allSignups],
            ['/admin/collections/campers', t.children],
            ['/admin/globals/signup-settings', t.signupSettings],
          ],
        },
        {
          title: t.groupCamps,
          links: [
            ['/admin/collections/camps', t.camps],
            ['/admin/collections/seasons', t.seasons],
            ['/admin/collections/updates', t.updates],
            ['/admin/collections/photos', t.photos],
          ],
        },
        {
          title: t.groupStar,
          links: [
            ['/admin/collections/stars', t.stars_],
            ['/admin/collections/contests', t.contests],
            ['/admin/collections/votes', t.votes],
          ],
        },
        {
          title: t.groupSite,
          links: [
            ['/admin/collections/performers', t.performers],
            ['/admin/collections/videos', t.videos],
            ['/admin/globals/site-settings', t.contact],
            ['/admin/collections/users', t.people],
          ],
        },
      ]
    : []

  return (
    <>
      <SetStepNav nav={[]} />
      <Gutter className="crfs-home">
        <header className="crfs-home__head">
          <div>
            <h1>{first ? t.hi(first) : t.hiThere}</h1>
            <p>
              {o.season ? (
                <>
                  {o.season.name}
                  {o.season.status === 'draft' && <span className="crfs-pill crfs-pill--draft">{t.draft}</span>}
                </>
              ) : (
                t.noSeason
              )}
            </p>
          </div>
          <a className="crfs-home__site" href={`/${lang}`} target="_blank" rel="noreferrer">
            {t.openSite} ↗
          </a>
        </header>

        {todo.length > 0 && (
          <section aria-label={t.needsYou} className="crfs-home__todo">
            {todo.map((i) => (
              <Link key={i.href} href={i.href} className={`crfs-todo${i.n ? ' crfs-todo--on' : ''}`}>
                {i.n ? (
                  <>
                    <strong>{i.n}</strong>
                    <span>{i.label}</span>
                  </>
                ) : (
                  <span>✓ {i.done}</span>
                )}
              </Link>
            ))}
          </section>
        )}

        <section aria-label={t.quick} className="crfs-home__actions">
          {actions.map((a) => (
            <Link key={a.href} href={a.href} className="crfs-action">
              {a.label}
            </Link>
          ))}
        </section>

        <section className="crfs-home__camps">
          <h2>{organizer ? t.campsThisSeason : t.yourCamps}</h2>
          {o.camps.length === 0 ? (
            <div className="crfs-empty">
              <p>{organizer ? (o.season ? t.noCamps : t.startHere) : t.noLeaderCamps}</p>
              {organizer && (
                <Link className="crfs-action" href={o.season ? '/admin/collections/camps/create' : '/admin/collections/seasons/create'}>
                  {o.season ? t.addCamp : t.addSeason}
                </Link>
              )}
            </div>
          ) : (
            <div className="crfs-camp-grid">
              {o.camps.map((c) => {
                const pct = fullness(c)
                return (
                  <article key={c.id} className="crfs-camp-card">
                    <h3>{c.name}</h3>
                    <p className="crfs-camp-card__dates">{formatRange(c.startDate, c.endDate, lang)}</p>
                    <p className="crfs-camp-card__count">
                      <strong>{c.signedUp}</strong>
                      {c.capacity ? ` / ${c.capacity}` : ''} {t.signedUp}
                    </p>
                    {c.capacity ? (
                      <div className="crfs-bar" role="img" aria-label={`${pct}%`}>
                        <span style={{ width: `${pct}%` }} className={pct >= 100 ? 'crfs-bar--full' : undefined} />
                      </div>
                    ) : null}
                    <p className="crfs-camp-card__split">
                      <span className="crfs-pill crfs-pill--paid">{t.paid(c.paid)}</span>
                      {c.waiting > 0 && <span className="crfs-pill crfs-pill--waiting">{t.waitingShort(c.waiting)}</span>}
                    </p>
                    <p className="crfs-camp-card__links">
                      <Link href={`/admin/collections/registrations?where[camp][equals]=${c.id}`}>{t.seeSignups}</Link>
                      {organizer && <Link href={`/admin/collections/camps/${c.id}`}>{t.editCamp}</Link>}
                      <a href={`/api/registrations/export?camp=${c.id}`} download>
                        {t.download}
                      </a>
                    </p>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        {more.length > 0 && (
          <section className="crfs-home__more">
            <h2>{t.everythingElse}</h2>
            <div className="crfs-more-grid">
              {more.map((g) => (
                <div key={g.title}>
                  <h3>{g.title}</h3>
                  <ul>
                    {g.links.map(([href, label]) => (
                      <li key={href}>
                        <Link href={href}>{label}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        <p className="crfs-home__help">
          {t.help} <Link href="/admin/guide">{t.guide}</Link>
        </p>
      </Gutter>
    </>
  )
}
