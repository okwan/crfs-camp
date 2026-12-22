import React from 'react'

import { CopyButton } from '@/components/CopyButton'
import type { SignupDictionary } from '@/i18n/signup'
import { money } from '@/signup/form'

type Props = {
  t: SignupDictionary
  title: string
  /** What's left to send, or null when a fee isn't set yet. */
  amount: number | null
  reference: string
  settings: { paymentEmail?: string | null; paymentNote?: string | null }
  /** Under the title, such as how many sign-ups this pays for. */
  children?: React.ReactNode
}

/** How to pay by e-transfer: how much, to whom and with which reference. */
export function PayBox({ t, title, amount, reference, settings, children }: Props) {
  return (
    <section className="pay" aria-labelledby="pay-heading">
      <h2 id="pay-heading">{title}</h2>
      {children}
      {settings.paymentEmail && amount != null ? (
        <dl className="pay-list">
          <div>
            <dt>{t.payAmount}</dt>
            <dd>{money(amount)} CAD</dd>
          </div>
          <div>
            <dt>{t.payTo}</dt>
            <dd>
              <span className="mono">{settings.paymentEmail}</span>
              <CopyButton value={settings.paymentEmail} label={t.copy} done={t.copied} />
            </dd>
          </div>
          <div>
            <dt>{t.payReference}</dt>
            <dd>
              <span className="mono">{reference}</span>
              <CopyButton value={reference} label={t.copy} done={t.copied} />
            </dd>
          </div>
        </dl>
      ) : (
        <p>{t.payPending}</p>
      )}
      {settings.paymentNote && <p className="hint">{settings.paymentNote}</p>}
    </section>
  )
}
