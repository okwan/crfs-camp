'use client'

import { useRouter } from 'next/navigation'
import React, { useId, useState } from 'react'

import type { UploadCamp } from '@/admin/photoUpload'
import { photoText } from '@/admin/text'
import { jpegName, preparePhoto } from '@/photos/preparePhoto'

type Status = { done: number; total: number; failed: number } | null

const isImage = (f: File) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name)

/**
 * The CMS uploader: choose the camp, read who must stay out of photos, tick consent, then drop
 * in or pick many photos. They're shrunk in the browser and go up one by one with progress.
 */
export function PhotoDrop({
  camps,
  initialCamp,
  lang,
}: {
  camps: UploadCamp[]
  initialCamp: number | null
  lang: 'en' | 'zh'
}) {
  const t = photoText(lang)
  const router = useRouter()
  const id = useId()
  const [campId, setCampId] = useState<number | null>(initialCamp)
  const [consent, setConsent] = useState(false)
  const [caption, setCaption] = useState('')
  const [status, setStatus] = useState<Status>(null)
  const [error, setError] = useState('')
  const [over, setOver] = useState(false)
  const busy = status != null && status.done + status.failed < status.total
  const camp = camps.find((c) => c.id === campId) ?? null

  if (!camps.length) {
    return (
      <section className="crfs-upload" aria-labelledby={`${id}-h`}>
        <h2 id={`${id}-h`}>📷 {t.title}</h2>
        <p className="crfs-upload__hint">{t.noCamps}</p>
      </section>
    )
  }

  async function upload(files: File[]) {
    const list = files.filter(isImage)
    if (!list.length || busy) return
    if (!camp) return setError(t.needCamp)
    if (!consent) return setError(t.needConsent)
    setError('')
    let done = 0
    let failed = 0
    setStatus({ done, total: list.length, failed })
    for (const file of list) {
      try {
        const body = new FormData()
        body.append('file', await preparePhoto(file), jpegName(file.name))
        body.append('_payload', JSON.stringify({ camp: camp.id, caption: caption.trim(), consentConfirmed: true }))
        const res = await fetch('/api/photos', { method: 'POST', body, credentials: 'include' })
        if (!res.ok) throw new Error(String(res.status))
        done++
      } catch {
        failed++
      }
      setStatus({ done, total: list.length, failed })
    }
    router.refresh()
  }

  const message =
    error ||
    (status &&
      (busy
        ? t.uploading(status.done + status.failed + 1, status.total)
        : [status.done ? t.uploaded(status.done) : '', status.failed ? t.failed(status.failed) : ''].filter(Boolean).join(' ')))

  return (
    <section className="crfs-upload" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`}>📷 {t.title}</h2>
      <div className="crfs-upload__row">
        <label className="crfs-upload__field">
          <span>{t.camp}</span>
          <select
            value={campId ?? ''}
            disabled={busy}
            onChange={(e) => {
              setCampId(e.target.value ? Number(e.target.value) : null)
              setConsent(false)
              setStatus(null)
              setError('')
            }}
          >
            <option value="">{t.pickCamp}</option>
            {camps.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="crfs-upload__field crfs-upload__grow">
          <span>{t.caption}</span>
          <input type="text" maxLength={200} value={caption} disabled={busy} onChange={(e) => setCaption(e.target.value)} />
        </label>
      </div>

      {camp &&
        (camp.noConsent.length ? (
          <div className="crfs-upload__noconsent" role="note">
            <p>{t.noConsent(camp.noConsent.length)}</p>
            <ul>
              {camp.noConsent.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="crfs-upload__hint">✓ {t.allConsent}</p>
        ))}

      <label className="crfs-upload__check">
        <input type="checkbox" checked={consent} disabled={busy} onChange={(e) => setConsent(e.target.checked)} />
        <span>{t.consent}</span>
      </label>

      <div
        className={`crfs-upload__drop${over ? ' is-over' : ''}${busy ? ' is-busy' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          void upload([...e.dataTransfer.files])
        }}
      >
        <span>{t.drop}</span>
        <label className="crfs-mini-btn crfs-mini-btn--big crfs-upload__choose" aria-disabled={busy}>
          {t.choose}
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={busy}
            onChange={(e) => {
              void upload([...(e.target.files ?? [])])
              e.target.value = ''
            }}
          />
        </label>
        <small>{t.dropHint}</small>
      </div>

      {status && (
        <progress className="crfs-upload__bar" max={status.total} value={status.done + status.failed} aria-hidden="true" />
      )}
      <p className="crfs-upload__status" role="status" aria-live="polite">
        {message}
        {camp && status && !busy && status.done > 0 && (
          <>
            {' '}
            <a href={`/${lang}/photos/${camp.id}`} target="_blank" rel="noreferrer">
              {t.viewAlbum}
            </a>
          </>
        )}
      </p>
    </section>
  )
}
