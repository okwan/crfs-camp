'use client'

import React, { useRef } from 'react'

/**
 * A plain form that only sends once. A quick double tap on a phone would otherwise send the
 * one-time sign-in link twice: the second one fails, and the browser shows that failure
 * even though the first one signed the person in.
 */
export function SubmitOnceForm(props: React.FormHTMLAttributes<HTMLFormElement>) {
  const sent = useRef(false)
  return (
    <form
      {...props}
      onSubmit={(e) => {
        if (sent.current) {
          e.preventDefault()
          return
        }
        sent.current = true
        e.currentTarget.setAttribute('aria-busy', 'true')
      }}
    />
  )
}
