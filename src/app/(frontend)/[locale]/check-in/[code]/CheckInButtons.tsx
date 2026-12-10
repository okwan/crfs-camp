'use client'

import React, { useState, useTransition } from 'react'

import type { AttendanceStatus } from '@/collections/Attendance'
import type { AttendanceDictionary } from '@/i18n/attendance'
import { fill } from '@/i18n/signup'

import { markAttendance } from '../../attendance/actions'

/** One-tap check-in after scanning a ticket. */
export function CheckInButtons(props: {
  registrationId: number
  date: string
  initial: AttendanceStatus | null
  t: AttendanceDictionary
}) {
  const { registrationId, date, t } = props
  const [status, setStatus] = useState(props.initial)
  const [error, setError] = useState(false)
  const [pending, startTransition] = useTransition()

  const set = (next: AttendanceStatus | null) =>
    startTransition(async () => {
      setError(false)
      const res = await markAttendance({ registrationId, date, status: next }).catch(() => null)
      if (res?.ok) setStatus(next)
      else setError(true)
    })

  const label = (s: AttendanceStatus) => ({ present: t.present, late: t.late, absent: t.absent })[s]

  return (
    <div className="checkin-actions">
      {status ? (
        <>
          <p className={`checkin-done status-${status}`} role="status">
            ✓ {fill(t.checkedIn, { status: label(status) })}
          </p>
          <button type="button" className="btn btn-quiet" disabled={pending} onClick={() => set(null)}>
            {t.undo}
          </button>
        </>
      ) : (
        <>
          <button type="button" className="btn btn-primary" disabled={pending} onClick={() => set('present')}>
            {t.checkIn}
          </button>
          <button type="button" className="btn btn-quiet" disabled={pending} onClick={() => set('late')}>
            {t.checkInLate}
          </button>
        </>
      )}
      {error && (
        <p className="checkin-warn" role="alert">
          {t.checkInError}
        </p>
      )}
    </div>
  )
}
