'use client'

import { useField, useForm } from '@payloadcms/ui'
import Link from 'next/link'
import React, { useState } from 'react'

import { starText } from '@/admin/text'
import { KidThumb } from '@/star/KidThumb'
import type { Look } from '@/star/StarPortrait'

type Props = {
  lang: 'en' | 'zh'
  id: number
  look: Look
  picture?: string
  starName: string
  creatorName: string
  bioEn: string
  bioZh: string
  catchphrase: string
  nextId: number | null
  waitingCount: number
}

export function StarReviewCard(p: Props) {
  const t = starText(p.lang)
  const { value: status, setValue } = useField<string>({ path: 'status' })
  const { submit } = useForm()
  const [saving, setSaving] = useState(false)
  const [decided, setDecided] = useState(false)

  const decide = async (to: 'approved' | 'rejected') => {
    setSaving(true)
    setValue(to)
    // Let the form take the new value before saving.
    await new Promise((r) => setTimeout(r, 0))
    await submit()
    setSaving(false)
    setDecided(true)
  }

  return (
    <section className="crfs-review" aria-label={p.starName}>
      <div className="crfs-review__pic">
        <KidThumb look={p.look} title={p.starName} px={360} picture={p.picture} saveTo={p.picture ? undefined : `/en/star/${p.id}/picture`} />
      </div>
      <div className="crfs-review__text">
        <p className={`crfs-pill crfs-pill--${status}`}>{t.status[status] ?? status}</p>
        <h2>{p.starName}</h2>
        <p className="crfs-review__by">{t.by(p.creatorName)}</p>
        {p.catchphrase && <p className="crfs-review__quote">“{p.catchphrase}”</p>}
        <h3>{t.storyEn}</h3>
        <p>{p.bioEn || t.noStory}</p>
        <h3>{t.storyZh}</h3>
        <p lang="zh-CN">{p.bioZh || t.noStory}</p>
        {!decided && <p className="crfs-review__check">{t.check}</p>}
        <div className="crfs-review__btns">
          {saving ? (
            <span>{t.saving}</span>
          ) : (
            <>
              {status !== 'approved' && (
                <button type="button" className="crfs-mini-btn crfs-mini-btn--go crfs-mini-btn--lg" onClick={() => decide('approved')}>
                  {t.approve}
                </button>
              )}
              {status !== 'rejected' && (
                <button type="button" className="crfs-mini-btn crfs-mini-btn--plain crfs-mini-btn--lg" onClick={() => decide('rejected')}>
                  {t.reject}
                </button>
              )}
            </>
          )}
          <a className="crfs-review__open" href={`/${p.lang}/star/${p.id}`} target="_blank" rel="noreferrer">
            {t.open}
          </a>
        </div>
        {decided && (
          <p className="crfs-review__next">
            {p.nextId ? (
              <Link href={`/admin/collections/stars/${p.nextId}`}>{t.next(p.waitingCount)}</Link>
            ) : (
              <Link href="/admin">{t.done}</Link>
            )}
          </p>
        )}
      </div>
    </section>
  )
}
