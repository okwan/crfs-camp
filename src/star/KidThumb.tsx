'use client'

import { useEffect, useRef, useState } from 'react'

import { BACKDROPS, StarPortrait, type Crop, type Look } from './StarPortrait'

/**
 * A picture of the 3D star wearing `look`. It shows the drawn portrait until the 3D picture
 * is ready (and keeps it where WebGL isn't available), and only renders once on screen.
 */
export function KidThumb({
  look,
  crop = 'full',
  className,
  title,
  px = 200,
}: {
  look: Look
  crop?: Crop
  className?: string
  title?: string
  /** Width of the 3D picture in pixels. */
  px?: number
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [seen, setSeen] = useState(false)
  const key = crop + px + JSON.stringify(look)
  const stage = !look.stage || look.stage === 'auto' ? look.performerType : look.stage
  const [top, bottom] = BACKDROPS[stage] ?? BACKDROPS.dancer

  useEffect(() => {
    const el = ref.current
    if (!el || seen || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true)
          io.disconnect()
        }
      },
      { rootMargin: '200px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [seen])

  useEffect(() => {
    if (!seen) return
    const stop = new AbortController()
    // Wait for picks to settle (sliders send many changes), and drop pictures no longer wanted.
    const timer = setTimeout(() => {
      import('@/components/three/snapshot')
        .then(({ snapshot }) => snapshot(look, crop, px, stop.signal))
        .then((u) => {
          if (!stop.signal.aborted && u) setUrl(u)
        })
        .catch(() => {})
    }, 250)
    return () => {
      clearTimeout(timer)
      stop.abort()
    }
    // `key` stands for look, crop and px.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seen, key])

  return (
    <span
      ref={ref}
      className={`kid-thumb kid-thumb-${crop} ${className ?? ''}`}
      data-ready={url ? '' : undefined}
      style={{ background: `radial-gradient(circle at 50% 35%, ${top}, ${bottom})` }}
    >
      <StarPortrait look={look} crop={crop} className="kid-thumb-art" title={title} />
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="kid-thumb-3d" draggable={false} />
      )}
    </span>
  )
}
