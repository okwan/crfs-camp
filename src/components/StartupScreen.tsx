'use client'

/* eslint-disable @next/next/no-img-element -- the poster is a CMS upload shown once, full screen */

import Image from 'next/image'
import React, { useEffect, useState } from 'react'

export const INTRO_KEY = 'crfs-intro-seen'

/**
 * Logo, then the season poster, then the home page. Plays once per device and can be skipped.
 * The timing lives in CSS, so the page still appears if scripts fail; a script in the layout
 * hides it before the first paint for repeat visits and for people who prefer reduced motion.
 */
export function StartupScreen({
  year,
  poster,
  skipLabel,
  tagline,
  headline,
}: {
  year: number
  poster: string | null
  skipLabel: string
  tagline: string
  headline: string
}) {
  const [gone, setGone] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(INTRO_KEY, '1')
    } catch {
      // storage is blocked: it just plays again next time
    }
    const done = () => {
      // Later visits to the home page in this tab skip it too.
      document.documentElement.dataset.intro = 'skip'
      setGone(true)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') done()
    }
    window.addEventListener('keydown', onKey)
    const timer = setTimeout(done, 2300)
    return () => {
      window.removeEventListener('keydown', onKey)
      clearTimeout(timer)
    }
  }, [])

  if (gone) return null

  return (
    <div
      className="intro-screen"
      onClick={() => {
        document.documentElement.dataset.intro = 'skip'
        setGone(true)
      }}
    >
      <div className="intro-logo" aria-hidden="true">
        <Image src="/brand/crfs-logo-white-text.svg" alt="" width={320} height={84} priority />
      </div>
      <div className="intro-poster" aria-hidden="true">
        {poster ? (
          <img src={poster} alt="" />
        ) : (
          <div className="intro-poster-art">
            <span className="intro-tag">
              CRFS {tagline} · {year}
            </span>
            <span className="intro-star">★</span>
            <span className="intro-headline">{headline}</span>
          </div>
        )}
      </div>
      <button type="button" className="intro-skip">
        {skipLabel}
      </button>
    </div>
  )
}
