'use client'

import { useRouter } from 'next/navigation'
import React, { useActionState, useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { RosterEntry } from '@/attendance/server'
import type { AttendanceStatus } from '@/collections/Attendance'
import type { Locale } from '@/i18n/config'
import type { AttendanceDictionary } from '@/i18n/attendance'
import { fill } from '@/i18n/signup'

import { markAttendance, sendAbsenceSummary, type SummaryState } from '../actions'

type Mark = AttendanceStatus | null
type Pending = Record<number, { status: Mark; at: number }>

const REFRESH_MS = 15_000
const BUTTONS: AttendanceStatus[] = ['present', 'late', 'absent']

export function RollCall({
  locale,
  campId,
  date,
  roster,
  t,
}: {
  locale: Locale
  campId: number
  date: string
  roster: RosterEntry[]
  t: AttendanceDictionary
}) {
  const router = useRouter()
  const storageKey = `crfs-attendance-${campId}-${date}`
  const [pending, setPending] = useState<Pending>({})
  // Marks the server has accepted, kept until a refresh brings back the same or newer data.
  const [confirmed, setConfirmed] = useState<Record<number, { status: Mark; markedAt: string }>>({})
  const [online, setOnline] = useState(true)
  const [saving, setSaving] = useState(false)
  // The sign-in ran out: marks stay on this phone until the leader signs in again.
  const [signedOut, setSignedOut] = useState(false)
  // Children whose mark the server turned down for good, so the leader knows it isn't saved.
  const [refused, setRefused] = useState<number[]>([])
  const flushing = useRef(false)
  // The queue of unsaved marks. The ref is the source of truth; state mirrors it for rendering.
  const pendingRef = useRef<Pending>({})

  // Marks from the server, with anything not yet saved laid on top.
  const marks = useMemo(() => {
    const m: Record<number, Mark> = {}
    for (const r of roster) {
      const c = confirmed[r.registrationId]
      m[r.registrationId] = c && (!r.markedAt || r.markedAt < c.markedAt) ? c.status : r.status
    }
    for (const [id, p] of Object.entries(pending)) m[Number(id)] = p.status
    return m
  }, [roster, pending, confirmed])

  const persist = useCallback(
    (next: Pending) => {
      pendingRef.current = next
      setPending(next)
      try {
        if (Object.keys(next).length) localStorage.setItem(storageKey, JSON.stringify(next))
        else localStorage.removeItem(storageKey)
      } catch {
        // Private browsing: marks still save while the page is open.
      }
    },
    [storageKey],
  )

  const flush = useCallback(async () => {
    if (flushing.current) return
    flushing.current = true
    setSaving(true)
    try {
      // Keep going until the queue is empty: marks tapped while saving join the next pass.
      let stop = false
      while (!stop && Object.keys(pendingRef.current).length) {
        for (const [id, p] of Object.entries(pendingRef.current)) {
          try {
            const res = await markAttendance({ registrationId: Number(id), date, status: p.status })
            setOnline(true)
            // Signed out: keep every mark and try again once they're back in.
            if (!res.ok && res.error === 'auth') {
              setSignedOut(true)
              stop = true
              break
            }
            setSignedOut(false)
            // Saved, or refused for good (not allowed / not a camp day): either way stop retrying.
            const rest = { ...pendingRef.current }
            if (rest[Number(id)]?.at === p.at) delete rest[Number(id)]
            persist(rest)
            if (res.ok) {
              setConfirmed((c) => ({
                ...c,
                [Number(id)]: { status: p.status, markedAt: res.markedAt ?? new Date().toISOString() },
              }))
              setRefused((r) => r.filter((x) => x !== Number(id)))
            } else setRefused((r) => [...new Set([...r, Number(id)])])
          } catch {
            setOnline(false)
            stop = true
            break
          }
        }
      }
    } finally {
      flushing.current = false
      setSaving(false)
    }
  }, [date, persist])

  // Pick up marks saved on this phone while it was offline.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      if (saved) {
        const parsed = JSON.parse(saved) as Pending
        void Promise.resolve().then(() => {
          persist(parsed)
          return flush()
        })
      }
    } catch {
      // ignore a damaged entry
    }
  }, [storageKey, flush, persist])

  // Retry when the signal comes back, and show other leaders' marks.
  useEffect(() => {
    const goOnline = () => {
      setOnline(true)
      void flush()
    }
    const goOffline = () => setOnline(false)
    // Coming back from the sign-in tab: send what was waiting right away.
    const goVisible = () => {
      if (document.visibilityState === 'visible' && Object.keys(pendingRef.current).length) void flush()
    }
    document.addEventListener('visibilitychange', goVisible)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    const timer = setInterval(() => {
      if (!navigator.onLine) return
      if (Object.keys(pendingRef.current).length) void flush()
      else router.refresh()
    }, REFRESH_MS)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
      document.removeEventListener('visibilitychange', goVisible)
      clearInterval(timer)
    }
  }, [flush, router])

  const mark = useCallback(
    (registrationId: number, status: AttendanceStatus, current: Mark) => {
      const next: Mark = current === status ? null : status
      persist({ ...pendingRef.current, [registrationId]: { status: next, at: Date.now() } })
      void flush()
    },
    [flush, persist],
  )

  const counts = { present: 0, late: 0, absent: 0, unmarked: 0 }
  for (const r of roster) {
    const s = marks[r.registrationId]
    if (s) counts[s]++
    else counts.unmarked++
  }
  const waiting = Object.keys(pending).length

  const [summary, summaryAction, summaryBusy] = useActionState<SummaryState, FormData>(
    sendAbsenceSummary,
    null,
  )

  if (roster.length === 0) return <p className="auth-lead">{t.nobody}</p>

  return (
    <>
      <div className="roll-card">
        <div className="rollcall-bar" role="status" aria-live="polite">
          <p className="rollcall-counts">{fill(t.summary, counts)}</p>
          <p className={`rollcall-sync${(!online || signedOut) && waiting ? ' is-offline' : ''}`}>
            {!online && waiting
              ? fill(t.offline, { n: waiting })
              : waiting && signedOut
                ? fill(t.signedOutWaiting, { n: waiting })
                : waiting
                  ? saving
                    ? t.saving
                    : fill(t.retrying, { n: waiting })
                  : refused.length
                    ? fill(t.markRefused, {
                        names: roster.filter((r) => refused.includes(r.registrationId)).map((r) => r.name).join(', '),
                      })
                    : t.saved}
            {waiting > 0 && signedOut && online && (
              <>
                {' '}
                {/* A new tab, so this page and its waiting marks stay open. */}
                <a href={`/${locale}/sign-in`} target="_blank" rel="noreferrer">
                  {t.signIn}
                </a>
              </>
            )}
          </p>
        </div>

        <ul className="roster">
          {roster.map((r) => {
            const status = marks[r.registrationId]
            return (
              <li key={r.registrationId} className={`camper-row${status ? ` is-${status}` : ''}`}>
                <div className="camper-id">
                  <p className="camper-name">
                    {r.name} <span className="camper-age">{r.age}</span>
                  </p>
                  <p className="camper-flags">
                    {r.allergies && <span className="flag flag-alert">{t.allergies}</span>}
                    {r.medical && <span className="flag flag-alert">{t.medical}</span>}
                    {!r.photos && <span className="flag">{t.noPhotos}</span>}
                    {!r.video && <span className="flag">{t.noVideo}</span>}
                  </p>
                  {(r.dropOffTime || r.pickUpTime) && (
                    <p className="camper-paper">
                      {[
                        r.dropOffTime && fill(t.signedIn, { time: r.dropOffTime }),
                        r.pickUpTime && fill(t.signedOut, { time: r.pickUpTime }),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                </div>
                <div className="mark-buttons" role="group" aria-label={r.name}>
                  {BUTTONS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      className={`mark mark-${b}`}
                      aria-pressed={status === b}
                      onClick={() => mark(r.registrationId, b, status)}
                    >
                      {t[b]}
                    </button>
                  ))}
                </div>
                <details className="camper-details">
                  <summary>{t.details}</summary>
                  <dl>
                    {r.allergies && (
                      <div>
                        <dt>{t.allergies}</dt>
                        <dd>{r.allergies}</dd>
                      </div>
                    )}
                    {r.medical && (
                      <div>
                        <dt>{t.medical}</dt>
                        <dd>{r.medical}</dd>
                      </div>
                    )}
                    {r.supportNeeds && (
                      <div>
                        <dt>{t.support}</dt>
                        <dd>{r.supportNeeds}</dd>
                      </div>
                    )}
                    <div>
                      <dt>{t.guardian}</dt>
                      <dd>
                        {r.guardianName}{' '}
                        {r.guardianPhone && (
                          <a href={`tel:${r.guardianPhone.replace(/[^\d+]/g, '')}`}>
                            {r.guardianPhone}
                          </a>
                        )}
                      </dd>
                    </div>
                    {r.emergency && (
                      <div>
                        <dt>{t.emergency}</dt>
                        <dd>{r.emergency}</dd>
                      </div>
                    )}
                  </dl>
                </details>
              </li>
            )
          })}
        </ul>
      </div>

      <form action={summaryAction} className="rollcall-summary">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="campId" value={campId} />
        <input type="hidden" name="date" value={date} />
        <button type="submit" className="btn btn-quiet" disabled={summaryBusy || waiting > 0}>
          {t.sendSummary}
        </button>
        {summary && (
          <p className="hint" role="status">
            {summary.sent != null
              ? fill(t.summarySent, { n: summary.sent })
              : summary.none
                ? t.summaryNone
                : t.summaryError}
          </p>
        )}
      </form>
      <p className="hint">{t.autoRefresh}</p>
    </>
  )
}
