'use client'

import React, { useRef } from 'react'

/**
 * Leans its contents towards the pointer in 3D, with a moving shine. Touch screens and
 * reduced-motion users get the card as it is.
 */
export function TiltCard({ children, className, max = 10 }: { children: React.ReactNode; className?: string; max?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const raf = useRef(0)

  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    cancelAnimationFrame(raf.current)
    raf.current = requestAnimationFrame(() => {
      el.style.setProperty('--ry', `${(x * max * 2).toFixed(2)}deg`)
      el.style.setProperty('--rx', `${(-y * max * 2).toFixed(2)}deg`)
      el.style.setProperty('--mx', `${((x + 0.5) * 100).toFixed(1)}%`)
      el.style.setProperty('--my', `${((y + 0.5) * 100).toFixed(1)}%`)
      el.dataset.tilting = 'true'
    })
  }
  const onLeave = () => {
    const el = ref.current
    if (!el) return
    cancelAnimationFrame(raf.current)
    el.style.setProperty('--ry', '0deg')
    el.style.setProperty('--rx', '0deg')
    delete el.dataset.tilting
  }

  return (
    <div ref={ref} className={['tilt', className].filter(Boolean).join(' ')} onPointerMove={onMove} onPointerLeave={onLeave}>
      <div className="tilt-inner">
        {children}
        <span className="tilt-shine" aria-hidden="true" />
      </div>
    </div>
  )
}
