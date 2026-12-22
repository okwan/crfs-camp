'use client'

import { useDocumentInfo, useForm, useFormModified, useTranslation } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

import { signupText } from '@/admin/text'

import { getOrder, markOrderPaid, type Order } from './order'

/** At the top of a sign-up a family pays for together with others: the whole payment, and one press to mark it all paid. */
export function OrderBox() {
  const { i18n } = useTranslation()
  const t = signupText(i18n.language)
  const { id } = useDocumentInfo()
  const { submit, setModified } = useForm()
  const modified = useFormModified()
  const [order, setOrder] = useState<Order | null>(null)
  const [step, setStep] = useState<'idle' | 'confirm' | 'saving' | 'failed'>('idle')

  useEffect(() => {
    let stale = false
    getOrder(id!).then((o) => !stale && setOrder(o))
    return () => {
      stale = true
    }
  }, [id])

  if (!order) return null
  const markAll = async () => {
    setStep('saving')
    // Keep anything typed on this page, such as a staff note.
    if (modified) await submit()
    if (!(await markOrderPaid(id!))) return setStep('failed')
    setModified(false)
    window.location.reload()
  }

  return (
    <div className="crfs-paybox">
      <div>
        <p>{t.orderBox(order.due != null ? `$${order.due}` : '', order.orderCode, order.waiting)}</p>
        <ul className="crfs-paybox__list">
          {order.signups.map((s) => (
            <li key={s.id}>
              {String(s.id) === String(id) ? <strong>{s.child}</strong> : <a href={`/admin/collections/registrations/${s.id}`}>{s.child}</a>}, {s.camp}
              {s.fee != null && `, $${s.fee}`}
              {s.status !== 'awaiting_payment' && ` (${t.status[s.status]})`}
            </li>
          ))}
        </ul>
      </div>
      {step === 'confirm' || step === 'saving' ? (
        <span className="crfs-confirm">
          <span>{step === 'saving' ? t.saving : t.confirm}</span>
          <button type="button" className="crfs-mini-btn crfs-mini-btn--go" disabled={step === 'saving'} onClick={markAll}>
            {t.yes}
          </button>
          <button type="button" className="crfs-mini-btn crfs-mini-btn--plain" disabled={step === 'saving'} onClick={() => setStep('idle')}>
            {t.cancel}
          </button>
        </span>
      ) : (
        <button type="button" className="crfs-mini-btn crfs-mini-btn--big" onClick={() => setStep('confirm')}>
          {step === 'failed' ? t.failed : t.markAllPaid(order.waiting)}
        </button>
      )}
    </div>
  )
}
