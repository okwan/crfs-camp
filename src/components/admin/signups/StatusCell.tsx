'use client'

import { useTranslation } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import type { DefaultCellComponentProps } from 'payload'
import React, { useState } from 'react'

import { signupText } from '@/admin/text'

import { getOrder, markOrderPaid, type Order } from './order'

const pillClass: Record<string, string> = { awaiting_payment: 'waiting', paid: 'paid', cancelled: 'cancelled' }

/** Status in the sign-up list: a coloured pill, and "Mark paid" right in the row (asks once, as it emails the family). */
export default function StatusCell({ cellData, rowData }: DefaultCellComponentProps) {
  const { i18n } = useTranslation()
  const t = signupText(i18n.language)
  const router = useRouter()
  const [markedPaid, setMarkedPaid] = useState(false)
  // Follows the list when it refreshes: marking one sign-up can mark others in the same payment.
  const status = markedPaid && cellData === 'awaiting_payment' ? 'paid' : String(cellData ?? '')
  const [step, setStep] = useState<'idle' | 'confirm' | 'saving' | 'failed'>('idle')
  // For a sign-up paid together with others: how many, and the whole amount.
  const [order, setOrder] = useState<Order | null>(null)

  const ask = async () => {
    if (rowData.orderCode) {
      const found = await getOrder(rowData.id)
      // Without it, one press would mark sign-ups the organizer was never told about.
      if (!found) return setStep('failed')
      setOrder(found)
    }
    setStep('confirm')
  }

  const save = async () => {
    if (order) return markOrderPaid(rowData.id)
    const res = await fetch(`/api/registrations/${rowData.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'paid' }),
    }).catch(() => null)
    return Boolean(res?.ok)
  }

  const markPaid = async () => {
    setStep('saving')
    if (!(await save())) return setStep('failed')
    setMarkedPaid(true)
    setStep('idle')
    router.refresh()
  }

  const stop = (e: React.SyntheticEvent) => e.stopPropagation()
  return (
    <span className="crfs-status" onClick={stop}>
      <span className={`crfs-pill crfs-pill--${pillClass[status] ?? 'none'}`}>{t.status[status] ?? status}</span>
      {status === 'awaiting_payment' && step === 'idle' && (
        <button type="button" className="crfs-mini-btn" onClick={ask}>
          {t.markPaid}
        </button>
      )}
      {step === 'confirm' && (
        <span className="crfs-confirm" role="group" aria-label={t.confirm}>
          <span>{order ? t.confirmOrder(order.due != null ? `$${order.due}` : '', order.waiting) : t.confirm}</span>
          <button type="button" className="crfs-mini-btn crfs-mini-btn--go" onClick={markPaid}>
            {t.yes}
          </button>
          <button type="button" className="crfs-mini-btn crfs-mini-btn--plain" onClick={() => setStep('idle')}>
            {t.cancel}
          </button>
        </span>
      )}
      {step === 'saving' && <span>{t.saving}</span>}
      {step === 'failed' && (
        <button type="button" className="crfs-mini-btn" onClick={ask}>
          {t.failed}
        </button>
      )}
    </span>
  )
}
