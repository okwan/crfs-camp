'use client'

import { useFormFields } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

export type Audience = { families: number; chinese: number }

/** How many families the update being written would email, kept current as its season and camps change. */
export function useAudience(): Audience | null {
  const season = useFormFields(([f]) => f.season?.value)
  const camps = useFormFields(([f]) => f.camps?.value)
  const [audience, setAudience] = useState<Audience | null>(null)
  const key = JSON.stringify([season, camps])

  useEffect(() => {
    const ctrl = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/updates/audience', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: key === 'null' ? '{}' : JSON.stringify({ season: JSON.parse(key)[0], camps: JSON.parse(key)[1] }),
          signal: ctrl.signal,
        })
        if (res.ok) setAudience(await res.json())
      } catch {
        // Aborted or offline: keep the last answer.
      }
    }, 300)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [key])

  return audience
}
