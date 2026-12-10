'use client'

/* eslint-disable @next/next/no-img-element -- private files are served with the signed-in cookie, not through the image optimizer */

import { useRouter } from 'next/navigation'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import type { PhotosDictionary } from '@/i18n/photos'
import { fill } from '@/i18n/signup'

export type GridPhoto = {
  id: number
  url: string
  thumb: string
  caption: string
  width: number
  height: number
  hidden: boolean
  filename: string
  /** The camp day it was added, like "Day 2 · Tuesday". Photos are shown under these headings. */
  group: string
}

/** Photos in their order, split under day headings, each keeping its place in the whole album. */
function groupsOf(photos: GridPhoto[]) {
  const groups: { label: string; items: { p: GridPhoto; i: number }[] }[] = []
  photos.forEach((p, i) => {
    const last = groups[groups.length - 1]
    if (last && last.label === p.group) last.items.push({ p, i })
    else groups.push({ label: p.group, items: [{ p, i }] })
  })
  return groups
}

export function PhotoGrid({ photos, canHide, t }: { photos: GridPhoto[]; canHide: boolean; t: PhotosDictionary }) {
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState<number | null>(null)
  const current = open != null ? photos[open] : null

  const show = (i: number) => {
    setOpen(i)
    if (!dialog.current?.open) dialog.current?.showModal()
  }
  const step = useCallback(
    (d: number) => setOpen((i) => (i == null ? i : (i + d + photos.length) % photos.length)),
    [photos.length],
  )

  useEffect(() => {
    const el = dialog.current
    if (!el) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') step(1)
      if (e.key === 'ArrowLeft') step(-1)
    }
    const onClose = () => setOpen(null)
    el.addEventListener('keydown', onKey)
    el.addEventListener('close', onClose)
    return () => {
      el.removeEventListener('keydown', onKey)
      el.removeEventListener('close', onClose)
    }
  }, [step])

  // Swipe left and right on phones.
  const touchX = useRef<number | null>(null)

  async function toggleHidden(p: GridPhoto) {
    const res = await fetch(`/api/photos/${p.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hidden: !p.hidden }),
    })
    if (res.ok) router.refresh()
  }

  return (
    <>
      {groupsOf(photos).map((g) => (
        <section key={g.label} className="photo-day" aria-label={g.label}>
          {g.label && <h2 className="photo-day-heading">{g.label}</h2>}
          <ul className="photo-grid">
            {g.items.map(({ p, i }) => (
              <li key={p.id} className={p.hidden ? 'is-hidden' : undefined}>
                <button type="button" onClick={() => show(i)} aria-label={p.caption || fill(t.photoOf, { i: i + 1, n: photos.length })}>
                  <img src={p.thumb} alt="" loading="lazy" width={300} height={300} />
                </button>
                {p.hidden && <span className="photo-hidden-tag">{t.hidden}</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}

      <dialog
        ref={dialog}
        className="lightbox"
        aria-label={current ? fill(t.photoOf, { i: (open ?? 0) + 1, n: photos.length }) : undefined}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close()
        }}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current == null) return
          const dx = e.changedTouches[0].clientX - touchX.current
          if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1)
          touchX.current = null
        }}
      >
        {current && (
          <figure>
            <img src={current.url} alt={current.caption} width={current.width || undefined} height={current.height || undefined} />
            <figcaption>
              <span className="lightbox-count">{fill(t.photoOf, { i: (open ?? 0) + 1, n: photos.length })}</span>
              {current.caption && <span>{current.caption}</span>}
            </figcaption>
            <div className="lightbox-actions">
              {photos.length > 1 && (
                <>
                  <button type="button" className="btn btn-quiet" onClick={() => step(-1)}>
                    ← {t.previous}
                  </button>
                  <button type="button" className="btn btn-quiet" onClick={() => step(1)}>
                    {t.next} →
                  </button>
                </>
              )}
              <a className="btn btn-quiet" href={current.url} download={current.filename}>
                {t.download}
              </a>
              {canHide && (
                <button type="button" className="btn btn-quiet" onClick={() => toggleHidden(current)}>
                  {current.hidden ? `✓ ${t.hidden}` : t.hide}
                </button>
              )}
              <button type="button" className="btn btn-primary" onClick={() => dialog.current?.close()} autoFocus>
                {t.close}
              </button>
            </div>
          </figure>
        )}
      </dialog>
    </>
  )
}
