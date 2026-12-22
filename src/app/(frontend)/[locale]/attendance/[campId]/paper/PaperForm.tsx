'use client'

import { useRouter } from 'next/navigation'
import React, { useState, useTransition } from 'react'

import type { AttendanceDictionary } from '@/i18n/attendance'
import { fill } from '@/i18n/signup'

import { savePaperSheet, type PaperRow, type PaperResult } from '../../actions'

type Row = PaperRow & { name: string; guardianName: string }
type Field = 'dropOffTime' | 'dropOffBy' | 'pickUpTime' | 'pickUpBy'

/** One line per child, laid out like the paper sheet: drop-off time and name, pick-up time and name. */
export function PaperForm({
  campId,
  date,
  rows: initial,
  t,
}: {
  campId: number
  date: string
  rows: Row[]
  t: AttendanceDictionary
}) {
  const router = useRouter()
  const [rows, setRows] = useState(initial)
  const [result, setResult] = useState<PaperResult | null>(null)
  const [busy, startSaving] = useTransition()

  const set = (i: number, field: Field, value: string) => {
    setResult(null)
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [field]: value } : r)))
  }

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    startSaving(async () => {
      const res = await savePaperSheet({
        campId,
        date,
        rows: rows.map(({ registrationId, dropOffTime, dropOffBy, pickUpTime, pickUpBy }) => ({
          registrationId,
          dropOffTime,
          dropOffBy,
          pickUpTime,
          pickUpBy,
        })),
      }).catch((): PaperResult => ({ ok: false, error: 'invalid' }))
      setResult(res)
      if (res.ok) router.refresh()
    })
  }

  return (
    <form className="paper-form roll-card" onSubmit={save}>
      <ul className="paper-rows">
        {rows.map((r, i) => (
          <li key={r.registrationId} className="paper-row">
            <p className="camper-name">{r.name}</p>
            <datalist id={`adults-${r.registrationId}`}>
              {r.guardianName && <option value={r.guardianName} />}
            </datalist>
            {(
              [
                ['dropOffTime', 'dropOffBy', t.dropOff],
                ['pickUpTime', 'pickUpBy', t.pickUp],
              ] as const
            ).map(([time, by, legend]) => (
              <fieldset key={time} className="paper-pair">
                <legend>{legend}</legend>
                <label>
                  <span>{t.time}</span>
                  <input type="time" value={r[time]} onChange={(e) => set(i, time, e.target.value)} />
                </label>
                <label>
                  <span>{t.signedBy}</span>
                  <input
                    type="text"
                    maxLength={80}
                    autoComplete="off"
                    list={`adults-${r.registrationId}`}
                    value={r[by]}
                    onChange={(e) => set(i, by, e.target.value)}
                  />
                </label>
              </fieldset>
            ))}
          </li>
        ))}
      </ul>
      <div className="paper-save">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? t.savingSheet : t.save}
        </button>
        <p className="hint" role="status">
          {result &&
            (result.ok
              ? result.changed
                ? fill(t.sheetSaved, { n: result.changed })
                : t.sheetNoChanges
              : t.sheetError)}
        </p>
      </div>
    </form>
  )
}
