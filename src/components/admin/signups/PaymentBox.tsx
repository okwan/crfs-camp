'use client'

import { useField, useForm, useFormFields, useTranslation } from '@payloadcms/ui'
import React, { useState } from 'react'

import { signupText } from '@/admin/text'

import { OrderBox } from './OrderBox'

/** At the top of a sign-up: what payment to look for, and a one-press "Mark paid" that saves straight away. */
export default function PaymentBox() {
  const { i18n } = useTranslation()
  const t = signupText(i18n.language)
  const { value: status, setValue } = useField<string>({ path: 'status' })
  const code = useFormFields(([fields]) => fields.ticketCode?.value as string | undefined)
  const orderCode = useFormFields(([fields]) => fields.orderCode?.value as string | undefined)
  const fee = useFormFields(([fields]) => fields.fee?.value as number | undefined)
  const paidAt = useFormFields(([fields]) => fields.paidAt?.value as string | undefined)
  const { value: refundedAt, setValue: setRefundedAt } = useField<string>({ path: 'refundedAt' })
  const { submit } = useForm()
  const [confirming, setConfirming] = useState(false)

  if (!code) return null
  const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString(i18n.language === 'zh' ? 'zh-CN' : 'en-CA', { dateStyle: 'medium' }) : '')
  const money = fee != null ? `$${fee}` : ''
  if (status === 'paid') return <div className="crfs-paybox crfs-paybox--paid">✓ {t.paidBox(day(paidAt))}</div>
  // Only once the cancellation is saved with its paid date.
  if (status === 'cancelled' && paidAt) {
    if (refundedAt) return <div className="crfs-paybox crfs-paybox--paid">✓ {t.refundedBox(day(refundedAt))}</div>
    return (
      <div className="crfs-paybox">
        <p>{t.refundBox(money)}</p>
        <button
          type="button"
          className="crfs-mini-btn crfs-mini-btn--big"
          onClick={async () => {
            setRefundedAt(new Date().toISOString())
            await new Promise((r) => setTimeout(r, 0))
            await submit()
          }}
        >
          {t.markRefunded}
        </button>
      </div>
    )
  }
  if (status !== 'awaiting_payment') return null
  if (orderCode) return <OrderBox />

  return (
    <div className="crfs-paybox">
      <p>{t.waitingBox(money, code)}</p>
      {confirming ? (
        <span className="crfs-confirm">
          <span>{t.confirm}</span>
          <button
            type="button"
            className="crfs-mini-btn crfs-mini-btn--go"
            onClick={async () => {
              setValue('paid')
              // Let the form take the new value before saving.
              await new Promise((r) => setTimeout(r, 0))
              await submit()
              setConfirming(false)
            }}
          >
            {t.yes}
          </button>
          <button type="button" className="crfs-mini-btn crfs-mini-btn--plain" onClick={() => setConfirming(false)}>
            {t.cancel}
          </button>
        </span>
      ) : (
        <button type="button" className="crfs-mini-btn crfs-mini-btn--big" onClick={() => setConfirming(true)}>
          {t.markPaid}
        </button>
      )}
    </div>
  )
}
