'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState, type ComponentProps } from 'react'

import type StageSceneType from './StageScene'

// Three.js loads only on the pages that use it, after the page itself has shown.
const StageScene = dynamic(() => import('./StageScene'), { ssr: false })

type Props = ComponentProps<typeof StageSceneType>

/** The home page's 3D backdrop is decoration: skip it where it would cost the most. */
function heroWorthIt() {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number }
  if (window.innerWidth < 700) return false
  if (nav.connection?.saveData) return false
  if ((nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4) return false
  return true
}

export function Stage3D(props: Props) {
  // The studio star loads right away; the home backdrop waits until the page is idle.
  const [show, setShow] = useState(props.variant !== 'hero')
  useEffect(() => {
    if (props.variant !== 'hero' || !heroWorthIt()) return
    let idle = 0
    const go = () => {
      const ric = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1200))
      idle = ric(() => setShow(true), { timeout: 4000 })
    }
    if (document.readyState === 'complete') go()
    else window.addEventListener('load', go, { once: true })
    return () => {
      window.removeEventListener('load', go)
      window.cancelIdleCallback?.(idle)
    }
  }, [props.variant])
  return show ? <StageScene {...props} /> : null
}
