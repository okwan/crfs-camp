/* eslint-disable @next/next/no-img-element -- static brand SVGs */
import React from 'react'

/** The CRFS logo on the CMS sign-in screen, with the right text colour for light and dark mode. */
export default function Logo() {
  return (
    <div className="crfs-admin-logo">
      <img src="/brand/crfs-logo-dark-text.svg" alt="Christian Respite Family Service" className="crfs-logo-light" />
      <img src="/brand/crfs-logo-white-text.svg" alt="Christian Respite Family Service" className="crfs-logo-dark" />
      <p>Summer Camps · CMS</p>
    </div>
  )
}
