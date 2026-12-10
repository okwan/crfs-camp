import React from 'react'

import type { Locale } from '@/i18n/config'
import { getScheduleDictionary } from '@/i18n/schedule'
import { fill } from '@/i18n/signup'
import type { Update } from '@/payload-types'
import { formatDate } from '@/signup/dates'

export function UpdatesList({
  updates,
  locale,
  showCamps = false,
}: {
  updates: Update[]
  locale: Locale
  showCamps?: boolean
}) {
  const t = getScheduleDictionary(locale)
  return (
    <ol className="update-list">
      {updates.map((u) => {
        const camps = (u.camps ?? []).filter((c) => typeof c === 'object')
        return (
          <li key={u.id} className={`update${u.urgent ? ' is-urgent' : ''}`}>
            <p className="update-meta">
              {u.urgent && <span className="update-flag">{t.urgent}</span>}
              <time dateTime={u.createdAt}>
                {fill(t.posted, { date: formatDate(u.createdAt, locale, { year: 'numeric' }) })}
              </time>
              {showCamps && (
                <span className="update-camps">
                  {camps.length > 0 ? camps.map((c) => c.name).join(', ') : t.allCamps}
                </span>
              )}
            </p>
            <h3>{u.title}</h3>
            {u.body
              .split(/\n\s*\n/)
              .map((p) => p.trim())
              .filter(Boolean)
              .map((p, i) => (
                <p key={i} className="update-body">
                  {p}
                </p>
              ))}
          </li>
        )
      })}
    </ol>
  )
}
