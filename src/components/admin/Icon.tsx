import React from 'react'

/** The small CRFS mark in the CMS navigation. */
export default function Icon() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-label="CRFS" role="img" className="crfs-admin-icon">
      <circle cx="12" cy="12" r="11" fill="#0f3946" />
      <path d="M12 17.2s-5-3-5-6.6A2.7 2.7 0 0 1 12 9a2.7 2.7 0 0 1 5 1.6c0 3.6-5 6.6-5 6.6Z" fill="#CC969F" />
      <path d="M5 15.5c2.2 2.6 4.4 3.6 7 3.6s4.8-1 7-3.6" fill="none" stroke="#3FA9CC" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}
