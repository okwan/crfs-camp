import Link from 'next/link'
import type { ServerProps } from 'payload'
import React from 'react'

import { hasRole } from '@/access/roles'

/** A short to-do list at the top of the CMS dashboard, so organizers see what needs them today. */
export default async function Welcome({ payload, user }: ServerProps) {
  if (!user || !hasRole(user, 'organizer', 'leader')) return null
  const count = async (collection: 'registrations' | 'stars', where: object) =>
    (await payload.count({ collection, where: where as never, overrideAccess: true })).totalDocs

  const organizer = hasRole(user, 'organizer')
  const [unpaid, stars] = organizer
    ? await Promise.all([
        count('registrations', { status: { equals: 'awaiting_payment' } }),
        count('stars', { status: { equals: 'submitted' } }),
      ])
    : [0, 0]

  const items = [
    organizer && {
      href: '/admin/collections/registrations?where[status][equals]=awaiting_payment',
      n: unpaid,
      label: unpaid === 1 ? 'sign-up waiting for an e-transfer' : 'sign-ups waiting for an e-transfer',
    },
    organizer && {
      href: '/admin/collections/stars?where[status][equals]=submitted',
      n: stars,
      label: stars === 1 ? 'Build-A-Star entry to approve' : 'Build-A-Star entries to approve',
    },
  ].filter(Boolean) as { href: string; n: number; label: string }[]

  return (
    <section className="crfs-welcome">
      <h2>Hi {String(user.name ?? '').split(' ')[0] || 'there'} 👋</h2>
      {items.length > 0 && (
        <ul>
          {items.map((i) => (
            <li key={i.href}>
              <Link href={i.href}>
                <strong>{i.n}</strong> {i.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="crfs-welcome-links">
        <Link href="/admin/guide">Organizer guide</Link> · <Link href="/en/attendance">Take attendance</Link> · <Link href="/en/photos">Camp photos</Link> ·{' '}
        <a href="/en" target="_blank" rel="noreferrer">
          Open the site ↗
        </a>
      </p>
    </section>
  )
}
