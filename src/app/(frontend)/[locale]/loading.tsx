import Image from 'next/image'
import React from 'react'

/** Shown instantly while a page loads: the real top bar and stage, with soft placeholders. */
export default function Loading() {
  return (
    <div className="skeleton-page" aria-busy="true">
      <header className="topbar">
        <span className="brand">
          <Image src="/brand/crfs-logo-white-text.svg" alt="Christian Respite Family Service" width={200} height={52} priority />
        </span>
        <div className="topbar-actions" aria-hidden="true">
          <span className="sk sk-pill" />
          <span className="sk sk-pill" />
          <span className="sk sk-pill sk-sun" />
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        <section className="stage stage-compact">
          <div className="wrap">
            <span className="sk sk-title" />
            <span className="sk sk-line" />
            <span className="sk sk-line sk-short" />
          </div>
        </section>
        <div className="wrap sk-cards" aria-hidden="true">
          <span className="sk sk-card" />
          <span className="sk sk-card" />
          <span className="sk sk-card" />
        </div>
        <p className="visually-hidden" role="status">
          Loading… 加载中…
        </p>
      </main>
    </div>
  )
}
