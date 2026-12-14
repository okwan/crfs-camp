'use client'

import { SaveButton, useField, useForm, useFormFields, useTranslation } from '@payloadcms/ui'
import React, { useState } from 'react'

import { updateText } from '@/admin/text'

import { useAudience } from './useAudience'

/** Save for updates: when the save would email families, asks once with the number first. */
export default function SaveWithConfirm() {
  const { i18n } = useTranslation()
  const t = updateText(i18n.language)
  const { submit } = useForm()
  const notifiedAt = useFormFields(([f]) => f.notifiedAt?.value)
  const { value: emailFamilies, setValue } = useField<boolean>({ path: 'emailFamilies' })
  const audience = useAudience()
  const [asking, setAsking] = useState(false)

  if (!emailFamilies || notifiedAt) return <SaveButton />

  const save = async (send: boolean) => {
    if (!send) {
      setValue(false)
      await new Promise((r) => setTimeout(r, 0))
    }
    setAsking(false)
    await submit()
  }

  return (
    <span className="crfs-savewrap">
      <button type="button" className="btn btn--style-primary btn--size-medium" onClick={() => setAsking(true)}>
        {t.save}
      </button>
      {asking && (
        <div className="crfs-ask" role="dialog" aria-modal="false" aria-labelledby="crfs-ask-title">
          <p id="crfs-ask-title">
            <strong>{t.askTitle(audience?.families ?? 0)}</strong>
          </p>
          <p>{t.askBody}</p>
          <div className="crfs-ask__btns">
            <button type="button" className="crfs-mini-btn crfs-mini-btn--go" onClick={() => save(true)}>
              {t.yesSend}
            </button>
            <button type="button" className="crfs-mini-btn" onClick={() => save(false)}>
              {t.saveOnly}
            </button>
            <button type="button" className="crfs-mini-btn crfs-mini-btn--plain" onClick={() => setAsking(false)}>
              {t.cancel}
            </button>
          </div>
        </div>
      )}
    </span>
  )
}
