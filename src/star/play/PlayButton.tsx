'use client'

import dynamic from 'next/dynamic'
import React, { useState } from 'react'

import type { PlayProps } from './PlayStage'

/** Play mode carries three.js, so it only loads once a child opens it. */
export const PlayStage = dynamic(() => import('./PlayStage'), { ssr: false })

/** A button that opens play mode with a saved star. */
export function PlayButton({ label, className, ...play }: PlayProps & { label: string; className?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {label}
      </button>
      {open && <PlayStage {...play} onClose={() => setOpen(false)} />}
    </>
  )
}
