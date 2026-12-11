'use client'

import dynamic from 'next/dynamic'

import type { StageVariant } from './StageScene'

// Three.js loads only on the pages that use it, after the page itself has shown.
const StageScene = dynamic(() => import('./StageScene'), { ssr: false })

export function Stage3D(props: { variant: StageVariant; burst?: number }) {
  return <StageScene {...props} />
}
