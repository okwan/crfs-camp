'use client'

import { useAuth, useDocumentInfo, useTranslation } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useEffect, useState } from 'react'

import { eraseText } from '@/admin/text'

type Counts = { children: number; signups: number; marks: number; stars: number; refunds: number }

/** On a person's or child's page: says what deleting removes, then does it after a second press. */
export default function EraseBox() {
  const { id, collectionSlug } = useDocumentInfo()
  const { user } = useAuth()
  const { i18n } = useTranslation()
  const router = useRouter()
  const t = eraseText(i18n.language)
  const [counts, setCounts] = useState<Counts | null>(null)
  const [step, setStep] = useState<'idle' | 'confirm' | 'working' | 'failed'>('idle')
  const kind = collectionSlug === 'users' ? 'users' : 'campers'
  // Organizers only, and never your own account.
  const show = Boolean(id) && user?.role === 'organizer' && !(kind === 'users' && user?.id === id)

  useEffect(() => {
    if (!show) return
    fetch(`/api/${kind}/${id}/erase-preview`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then(setCounts)
      .catch(() => setCounts(null))
  }, [show, kind, id])

  if (!show || !counts) return null

  const erase = async () => {
    setStep('working')
    const res = await fetch(`/api/${kind}/${id}`, { method: 'DELETE', credentials: 'include' }).catch(() => null)
    if (!res?.ok) return setStep('failed')
    router.push(`/admin/collections/${kind}`)
  }

  return (
    <div className="crfs-copybox crfs-erasebox">
      <h3>{t.title[kind]}</h3>
      <p>
        {t.explain} {t.counts(counts)}
      </p>
      <p>{t.photos}</p>
      {counts.refunds > 0 && <p role="alert">{t.refund(counts.refunds)}</p>}
      {step === 'confirm' || step === 'working' ? (
        <span className="crfs-confirm">
          <span>{step === 'working' ? t.working : t.ask}</span>
          <button type="button" className="crfs-mini-btn crfs-mini-btn--go" onClick={erase} disabled={step === 'working'}>
            {t.yes}
          </button>
          <button type="button" className="crfs-mini-btn crfs-mini-btn--plain" onClick={() => setStep('idle')} disabled={step === 'working'}>
            {t.cancel}
          </button>
        </span>
      ) : (
        <button type="button" className="crfs-mini-btn crfs-mini-btn--big" onClick={() => setStep('confirm')}>
          {t.button}
        </button>
      )}
      {step === 'failed' && <p role="alert">{t.failed}</p>}
    </div>
  )
}
