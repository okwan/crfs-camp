'use client'

import React, { useEffect } from 'react'

const CHANNEL = 'crfs-google-signin' // GOOGLE_POPUP_CHANNEL in src/auth/google.ts

/**
 * Opens Google's account picker in a small pop-up window over the CMS login page.
 * When the pop-up finishes it tells this page where to go (/admin, or back here on an error)
 * and closes. If the browser blocks pop-ups, the button works as a plain link instead.
 */
export function GoogleButton({ href, label }: { href: string; label: string }) {
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel(CHANNEL)
    channel.onmessage = (event: MessageEvent<{ ok?: boolean; to?: string }>) => {
      const to = event.data?.to
      // Only follow addresses on this site.
      if (typeof to === 'string' && new URL(to, location.href).origin === location.origin) {
        location.assign(to)
      }
    }
    return () => channel.close()
  }, [])

  const open = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (typeof BroadcastChannel === 'undefined' || event.metaKey || event.ctrlKey || event.shiftKey) return
    const width = 480
    const height = 640
    const left = Math.max(0, window.screenX + (window.outerWidth - width) / 2)
    const top = Math.max(0, window.screenY + (window.outerHeight - height) / 2)
    const popup = window.open(
      `${href}&popup=1`,
      'crfs-google-signin',
      `popup=yes,width=${width},height=${height},left=${left},top=${top}`,
    )
    if (!popup) return // blocked: follow the link in this window
    event.preventDefault()
    popup.focus()
  }

  return (
    <a className="crfs-google-login__btn" href={href} onClick={open}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
      </svg>
      {label}
    </a>
  )
}
