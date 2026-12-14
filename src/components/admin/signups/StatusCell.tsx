'use client'

import { useTranslation } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import type { DefaultCellComponentProps } from 'payload'
import React, { useState } from 'react'

import { signupText } from '@/admin/text'

const pillClass: Record<string, string> = { awaiting_payment: 'waiting', paid: 'paid', cancelled: 'cancelled' }

/** Status in the sign-up list: a coloured pill, and "Mark paid" right in the row (asks once, as it emails the family). */
export default function StatusCell({ cellData, rowData }: DefaultCellComponentProps) {
  const { i18n } = useTranslation()
  const t = signupText(i18n.language)
  const router = useRouter()
  const [status, setStatus] = useState(String(cellData ?? ''))
  const [step, setStep] = useState<'idle' | 'confirm' | 'saving' | 'failed'>('idle')

  const markPaid = async () => {
    setStep('saving')
    const res = await fetch(`/api/registrations/${rowData.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'paid' }),
    }).catch(() => null)
    if (!res?.ok) return setStep('failed')
    setStatus('paid')
    setStep('idle')
    router.refresh()
  }

  const stop = (e: React.SyntheticEvent) => e.stopPropagation()
  return (
    <span className="crfs-status" onClick={stop}>
      <span className={`crfs-pill crfs-pill--${pillClass[status] ?? 'none'}`}>{t.status[status] ?? status}</span>
      {status === 'awaiting_payment' && step === 'idle' && (
        <button type="button" className="crfs-mini-btn" onClick={() => setStep('confirm')}>
          {t.markPaid}
        </button>
      )}
      {step === 'confirm' && (
        <span className="crfs-confirm" role="group" aria-label={t.confirm}>
          <span>{t.confirm}</span>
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
        <button type="button" className="crfs-mini-btn" onClick={() => setStep('confirm')}>
          {t.failed}
        </button>
      )}
    </span>
  )
}
