'use client'

import React, { useRef } from 'react'

const EDGE_LAYERS = 6

/**
 * The home page's admission ticket as a real card: it rests at an angle with visible
 * thickness, and leans toward a mouse or a finger dragged across it (sideways drags only,
 * so the page still scrolls). With reduced motion it stays in its resting pose.
 */
export function TicketTilt({ children, max = 12 }: { children: React.ReactNode; max?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const raf = useRef(0)

  const still = () =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const onMove = (e: React.PointerEvent) => {
    const el = ref.current
    if (!el || still()) return
    const r = el.getBoundingClientRect()
    const x = Math.min(Math.max((e.clientX - r.left) / r.width - 0.5, -0.5), 0.5)
    const y = Math.min(Math.max((e.clientY - r.top) / r.height - 0.5, -0.5), 0.5)
    cancelAnimationFrame(raf.current)
    raf.current = requestAnimationFrame(() => {
      el.style.setProperty('--lean-y', `${(x * max * 2).toFixed(2)}deg`)
      el.style.setProperty('--lean-x', `${(-y * max * 1.5).toFixed(2)}deg`)
      // the foil's shine follows the tilt, like a photocard turned in the light
      el.style.setProperty('--shine', `${Math.round((x + 0.5) * 100)}%`)
      el.dataset.leaning = 'true'
    })
  }

  const onLeave = () => {
    const el = ref.current
    if (!el) return
    cancelAnimationFrame(raf.current)
    el.style.removeProperty('--lean-y')
    el.style.removeProperty('--lean-x')
    el.style.removeProperty('--shine')
    delete el.dataset.leaning
  }

  return (
    <div
      ref={ref}
      className="ticket-3d"
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      onPointerUp={onLeave}
      onPointerCancel={onLeave}
    >
      <div className="ticket-3d-body">
        <span className="ticket-3d-shadow" aria-hidden="true" />
        {Array.from({ length: EDGE_LAYERS }, (_, i) => (
          <span
            key={i}
            className="ticket-3d-edge"
            aria-hidden="true"
            style={{ '--layer': i } as React.CSSProperties}
          />
        ))}
        {children}
      </div>
    </div>
  )
}
