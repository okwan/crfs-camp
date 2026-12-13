'use client'

import { useEffect } from 'react'

/**
 * Scrolls a sideways-scrolling strip (like the roll call's day tabs) so its current item is
 * in view on a narrow phone, without moving the page up or down.
 */
export function ScrollCurrentIntoView({ selector }: { selector: string }) {
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(selector)
    const strip = el?.parentElement
    if (!el || !strip || strip.scrollWidth <= strip.clientWidth) return
    strip.scrollLeft = el.offsetLeft - strip.offsetLeft - (strip.clientWidth - el.offsetWidth) / 2
  }, [selector])
  return null
}
