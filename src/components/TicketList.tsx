import Link from 'next/link'
import React from 'react'

import type { Locale } from '@/i18n/config'
import type { SignupDictionary } from '@/i18n/signup'
import type { Registration } from '@/payload-types'
import { formatRange } from '@/signup/dates'

/** A family's sign-ups, each opening its ticket. Needs camp and camper loaded (depth 1). */
export function TicketList({ regs, locale, t }: { regs: Registration[]; locale: Locale; t: SignupDictionary }) {
  const statusLabel = { paid: t.statusPaid, cancelled: t.statusCancelled, awaiting_payment: t.statusAwaiting }
  return (
    <ul className="ticket-list">
      {regs.map((r) => {
        const camp = typeof r.camp === 'object' ? r.camp : null
        const camper = typeof r.camper === 'object' ? r.camper : null
        return (
          <li key={r.id}>
            <Link href={`/${locale}/tickets/${r.ticketCode}`} className={`mini-ticket status-${r.status}`}>
              <span className="mini-name">{camper ? `${camper.firstName} ${camper.lastName}` : r.ticketCode}</span>
              {camp && (
                <span className="mini-camp">
                  {camp.name}
                  <br />
                  {formatRange(camp.startDate, camp.endDate, locale)}
                </span>
              )}
              <span className="mini-status">{statusLabel[r.status]}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
