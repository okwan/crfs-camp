'use client'

import { useEffect, useRef, useState } from 'react'

import { savedSnapshot } from './shotCache'
import { BACKDROPS, StarPortrait, type Crop, type Look } from './StarPortrait'

/** The picture-making module, loaded once on first use (it carries three.js). */
const shots = () => import('@/components/three/snapshot')

/** Sends a picture this browser made to the site, so other visitors needn't draw the star in 3D. */
async function upload(saveTo: string, url: string, look: Look) {
  const form = new FormData()
  form.set('picture', await (await fetch(url)).blob())
  form.set('look', JSON.stringify(look))
  await fetch(saveTo, { method: 'POST', body: form })
}

/**
 * A picture of the 3D star wearing `look`. Until it is ready a soft shimmer shows on the
 * backdrop colour; pictures are kept between visits, so a return visit is instant. Where
 * WebGL isn't available the drawn portrait shows instead. Only renders once on screen.
 *
 * A saved star passes `picture` (its saved image), which shows straight away with no 3D at all.
 * `saveTo` (for the star's family and organizers) sends a newly made picture to the site.
 */
export function KidThumb({
  look,
  crop = 'full',
  className,
  title,
  px = 200,
  picture,
  saveTo,
}: {
  look: Look
  crop?: Crop
  className?: string
  title?: string
  /** Width of the 3D picture in pixels. */
  px?: number
  /** The star's saved picture, when it has one. */
  picture?: string
  /** Where to save the picture once made. */
  saveTo?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [seen, setSeen] = useState(false)
  // A saved picture that fails to load falls back to drawing the star.
  const [savedBroken, setSavedBroken] = useState(false)
  const usesSaved = Boolean(picture) && !savedBroken
  const key = crop + px + JSON.stringify(look)
  const stage = !look.stage || look.stage === 'auto' ? look.performerType : look.stage
  const [top, bottom] = BACKDROPS[stage] ?? BACKDROPS.dancer

  useEffect(() => {
    const el = ref.current
    if (!el || seen || usesSaved || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true)
          io.disconnect()
        }
      },
      { rootMargin: '300px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [seen, usesSaved])

  useEffect(() => {
    if (!seen || usesSaved) return
    const stop = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    savedSnapshot(look, crop, px)
      .then(async (hit) => {
        // A picture made before shows straight away.
        if (stop.signal.aborted) return
        if (hit) return setUrl(hit)
        const { snapshot } = await shots()
        if (stop.signal.aborted) return
        // Otherwise wait for picks to settle (sliders send many changes), then make it.
        timer = setTimeout(() => {
          snapshot(look, crop, px, stop.signal)
            .then((u) => {
              if (stop.signal.aborted) return
              if (u) {
                setUrl(u)
                if (saveTo) upload(saveTo, u, look).catch(() => {})
              } else setFailed(true)
            })
            .catch(() => {})
        }, 200)
      })
      .catch(() => setFailed(true))
    return () => {
      clearTimeout(timer)
      stop.abort()
    }
    // `key` stands for look, crop and px.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seen, key, usesSaved])

  return (
    <span
      ref={ref}
      className={`kid-thumb kid-thumb-${crop} ${className ?? ''}`}
      data-ready={url || usesSaved ? '' : undefined}
      // Named when it stands alone; hidden when the card beside it already says whose star it is.
      {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })}
      style={{ background: `radial-gradient(circle at 50% 35%, ${top}, ${bottom})` }}
    >
      {failed && !url ? (
        <StarPortrait look={look} crop={crop} className="kid-thumb-art" />
      ) : (
        <svg className="kid-thumb-space" viewBox={VIEWBOX[crop]} aria-hidden="true" />
      )}
      {usesSaved ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={picture}
          alt=""
          className="kid-thumb-3d"
          draggable={false}
          loading="lazy"
          decoding="async"
          onError={() => setSavedBroken(true)}
        />
      ) : (
        url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className="kid-thumb-3d" draggable={false} />
        )
      )}
    </span>
  )
}

/** Same shapes as the portrait's crops, so the box keeps its size while the picture loads. */
const VIEWBOX: Record<Crop, string> = {
  full: '0 0 200 240',
  head: '0 0 124 124',
  face: '0 0 88 72',
  body: '0 0 160 100',
  extra: '0 0 124 124',
}
