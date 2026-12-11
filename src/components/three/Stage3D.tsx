'use client'

import dynamic from 'next/dynamic'

import type { ComponentProps } from 'react'

import type StageSceneType from './StageScene'

// Three.js loads only on the pages that use it, after the page itself has shown.
const StageScene = dynamic(() => import('./StageScene'), { ssr: false })

export function Stage3D(props: ComponentProps<typeof StageSceneType>) {
  return <StageScene {...props} />
}
