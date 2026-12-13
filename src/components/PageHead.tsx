import Link from 'next/link'
import React from 'react'

/**
 * The slim stage band at the top of a detail page (one album, one star, one check-in):
 * a way back, the page title and a short line under it, on the same deep teal as the
 * bigger heroes, so every page starts the same way.
 */
export function PageHead({
  back,
  title,
  sub,
  overlap = false,
  className,
  children,
}: {
  back?: { href: string; label: string }
  title?: React.ReactNode
  sub?: React.ReactNode
  /** Leave room under the band for a card that sits half on it. */
  overlap?: boolean
  className?: string
  children?: React.ReactNode
}) {
  return (
    <header className={`page-head${overlap ? ' page-head-overlap' : ''}${className ? ` ${className}` : ''}`}>
      <div className="wrap">
        {back && (
          <p className="page-back">
            <Link href={back.href}>← {back.label}</Link>
          </p>
        )}
        {title && <h1>{title}</h1>}
        {sub && <p className="page-sub">{sub}</p>}
        {children}
      </div>
    </header>
  )
}
