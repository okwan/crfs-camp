'use client'

import { CheckboxInput, useField, useFormFields, useLocale, useTranslation } from '@payloadcms/ui'
import React, { useState } from 'react'

import { updateText } from '@/admin/text'

import { useAudience } from './useAudience'

/** "Email these families when I save", with who it reaches and a test email to yourself. */
export default function EmailFamiliesField({ path }: { path: string }) {
  const { i18n } = useTranslation()
  const t = updateText(i18n.language)
  const locale = useLocale()
  const { value, setValue } = useField<boolean>({ path })
  const draft = useFormFields(([f]) => ({
    title: f.title?.value,
    body: f.body?.value,
    urgent: f.urgent?.value,
  }))
  const audience = useAudience()
  const [test, setTest] = useState<{ state: 'idle' | 'sending' | 'sent' | 'failed'; to?: string }>({ state: 'idle' })

  const sendTest = async () => {
    setTest({ state: 'sending' })
    const res = await fetch('/api/updates/test-email', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...draft, locale: locale?.code }),
    }).catch(() => null)
    if (!res?.ok) return setTest({ state: 'failed' })
    setTest({ state: 'sent', to: (await res.json()).to })
  }

  return (
    <div className="crfs-emailbox">
      <CheckboxInput id="field-emailFamilies" name={path} checked={Boolean(value)} onToggle={() => setValue(!value)} label={t.checkbox} />
      {audience && (
        <p className="crfs-emailbox__who">
          {t.reaches(audience.families)} {audience.chinese > 0 && t.chinese(audience.chinese)}
        </p>
      )}
      <p className="crfs-emailbox__test">
        <button type="button" className="crfs-mini-btn" onClick={sendTest} disabled={test.state === 'sending'}>
          {test.state === 'sending' ? t.testing : t.test}
        </button>
        {test.state === 'sent' && <span role="status">✓ {t.testSent(test.to ?? '')}</span>}
        {test.state === 'failed' && <span role="alert">{t.testFailed}</span>}
      </p>
    </div>
  )
}
