import Image from 'next/image'
import React from 'react'

import { roleLabel, type PromoDictionary } from '@/i18n/promo'
import type { Performer } from '@/payload-types'

export function PerformerCard({ p, t }: { p: Performer; t: PromoDictionary }) {
  const photo = typeof p.photo === 'object' && p.photo?.url ? p.photo : null
  const initials = p.name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return (
    <li className={`performer role-${p.role}`}>
      <div className="performer-photo">
        {photo ? (
          <Image src={photo.url!} alt="" width={320} height={400} sizes="(max-width: 560px) 45vw, 16rem" />
        ) : (
          <span className="performer-initials" aria-hidden="true">
            <span className="overprint" data-ink={initials}>
              {initials}
            </span>
          </span>
        )}
      </div>
      <h3>{p.name}</h3>
      <p className="performer-role">{roleLabel(t, p.role)}</p>
      {p.bio && <p className="performer-bio">{p.bio}</p>}
    </li>
  )
}
