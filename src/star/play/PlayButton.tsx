'use client'

import dynamic from 'next/dynamic'
import React, { useState } from 'react'

import { fill } from '@/i18n/signup'

import type { PlayProps } from './PlayStage'

/** Play mode carries three.js, so it only loads once a child opens it. */
export const PlayStage = dynamic(() => import('./PlayStage'), {
  ssr: false,
  // The stage's dark backdrop shows at once, so a tap on a slow phone never looks ignored.
  loading: () => <div className="play-wait" aria-hidden="true" />,
})

export const PlayIcon = () => (
  <svg className="play-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 4.5v15l12.5-7.5z" />
  </svg>
)

/** A button that opens play mode with a saved star. */
export function PlayButton({ label, className, ...play }: PlayProps & { label: string; className?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}
        // A plain "Play" beside several stars also says whose it is.
        aria-label={label === play.t.playShort ? fill(play.t.playNamed, { name: play.name }) : undefined}
      >
        <PlayIcon />
        {label}
      </button>
      {open && <PlayStage {...play} onClose={() => setOpen(false)} />}
    </>
  )
}
