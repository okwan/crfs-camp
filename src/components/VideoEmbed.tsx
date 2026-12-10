'use client'

/* eslint-disable @next/next/no-img-element -- YouTube thumbnails are external and already sized */

import React, { useState } from 'react'

/**
 * Shows the thumbnail until someone taps play, so pages stay fast and nothing plays (or tracks) on its own.
 * Uses YouTube's privacy-enhanced domain and turns captions on.
 */
export function VideoEmbed({
  id,
  title,
  playLabel,
  lang,
}: {
  id: string
  title: string
  playLabel: string
  lang: 'en' | 'zh'
}) {
  const [playing, setPlaying] = useState(false)
  const hl = lang === 'zh' ? 'zh-CN' : 'en'
  return (
    <div className="video">
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&cc_load_policy=1&hl=${hl}&cc_lang_pref=${hl}`}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <button type="button" className="video-poster" onClick={() => setPlaying(true)} aria-label={playLabel}>
          <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" />
          <span className="video-play" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
