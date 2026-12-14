'use client'

import { useDocumentInfo, useTranslation } from '@payloadcms/ui'
import Link from 'next/link'
import React, { useState } from 'react'

import { seasonText } from '@/admin/text'

type Result = { id?: number; year?: number; camps?: number; error?: string }

/** On a season's page: one button that sets up next summer from this one. */
export default function CopyToNextYear() {
  const { id } = useDocumentInfo()
  const { i18n } = useTranslation()
  const t = seasonText(i18n.language)
  const [state, setState] = useState<'idle' | 'working' | 'done' | 'failed'>('idle')
  const [result, setResult] = useState<Result>({})
  if (!id) return null

  const copy = async () => {
    setState('working')
    const res = await fetch(`/api/seasons/${id}/copy-to-next-year`, { method: 'POST', credentials: 'include' }).catch(() => null)
    const body: Result = res ? await res.json().catch(() => ({})) : {}
    setResult(body)
    setState(res?.ok ? 'done' : 'failed')
  }

  return (
    <div className="crfs-copybox">
      <h3>{t.title}</h3>
      <p>{t.explain}</p>
      {state === 'done' && result.id ? (
        <p role="status">
          ✓ {t.done(result.camps ?? 0, result.year ?? 0)} <Link href={`/admin/collections/seasons/${result.id}`}>{t.open}</Link>
        </p>
      ) : (
        <button type="button" className="crfs-mini-btn crfs-mini-btn--big" onClick={copy} disabled={state === 'working'}>
          {state === 'working' ? t.working : t.button}
        </button>
      )}
      {state === 'failed' && <p role="alert">{result.error === 'exists' ? t.exists(result.year ?? 0) : t.failed}</p>}
    </div>
  )
}
