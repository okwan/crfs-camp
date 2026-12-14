'use client'

import { useRouter } from 'next/navigation'
import React, { useId, useState } from 'react'

import type { PhotosDictionary } from '@/i18n/photos'
import { fill } from '@/i18n/signup'
import { jpegName, preparePhoto } from '@/photos/preparePhoto'

type Status = { done: number; total: number; failed: number } | null

export function PhotoUploader({
  campId,
  noConsent,
  t,
}: {
  campId: number
  noConsent: string[]
  t: PhotosDictionary
}) {
  const router = useRouter()
  const id = useId()
  const [consent, setConsent] = useState(false)
  const [caption, setCaption] = useState('')
  const [status, setStatus] = useState<Status>(null)
  const [error, setError] = useState('')
  const busy = status != null && status.done + status.failed < status.total

  async function upload(files: FileList | null) {
    if (!files?.length) return
    if (!consent) {
      setError(t.needConsent)
      return
    }
    setError('')
    const list = [...files]
    let done = 0
    let failed = 0
    setStatus({ done, total: list.length, failed })
    for (const file of list) {
      try {
        const blob = await preparePhoto(file)
        const body = new FormData()
        body.append('file', blob, jpegName(file.name))
        body.append('_payload', JSON.stringify({ camp: campId, caption: caption.trim(), consentConfirmed: true }))
        const res = await fetch('/api/photos', { method: 'POST', body, credentials: 'include' })
        if (!res.ok) throw new Error(String(res.status))
        done++
      } catch {
        failed++
      }
      setStatus({ done, total: list.length, failed })
    }
    setCaption('')
    router.refresh()
  }

  return (
    <section className="uploader" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`}>{t.upload}</h2>
      <p className="hint">{t.uploadIntro}</p>
      {noConsent.length > 0 ? (
        <div className="no-consent" role="note">
          <p>{t.noConsent}</p>
          <ul>
            {noConsent.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="hint">{t.allConsent}</p>
      )}
      <label className="field">
        <span className="field-label">{t.caption}</span>
        <input type="text" maxLength={200} value={caption} onChange={(e) => setCaption(e.target.value)} />
      </label>
      <label className="check">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>{t.consent}</span>
      </label>
      <label className={`btn btn-primary btn-inline file-btn${busy ? ' is-busy' : ''}`} aria-disabled={busy}>
        {t.choose}
        <input
          type="file"
          accept="image/*"
          multiple
          disabled={busy}
          className="visually-hidden"
          onChange={(e) => {
            void upload(e.target.files)
            e.target.value = ''
          }}
        />
      </label>
      <p className="hint" role="status" aria-live="polite">
        {error ||
          (status &&
            (busy
              ? fill(t.uploading, { done: status.done + status.failed + 1, n: status.total })
              : [status.done ? fill(t.uploaded, { n: status.done }) : '', status.failed ? fill(t.failed, { n: status.failed }) : '']
                  .filter(Boolean)
                  .join(' ')))}
      </p>
    </section>
  )
}
