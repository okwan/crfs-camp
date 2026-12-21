'use client'

import React, { startTransition, useActionState, useState } from 'react'

import type { SignupDictionary } from '@/i18n/signup'

import { submitSignup, type SignupState } from './actions'

export type CampOption = {
  id: number
  name: string
  dates: string
  /** Daily hours, like '9:00 a.m. – 1:00 p.m.' */
  hours?: string
  ages: string | null
  fee: number | null
  spotsLeft: number | null
  /** Under way or over, so it can't be chosen. */
  started: boolean
}

export type CamperOption = {
  id: number
  name: string
  allergies: string
  medical: string
  supportNeeds: string
  emergencyName: string
  emergencyRelationship: string
  emergencyPhone: string
}

type Props = {
  locale: string
  t: SignupDictionary
  camps: CampOption[]
  campers: CamperOption[]
  guardian: { name: string; phone: string }
  waiverParagraphs: string[]
  initialCampId?: string
}

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? String(values[k]) : m))

export function SignupForm({ locale, t, camps, campers, guardian, waiverParagraphs, initialCampId }: Props) {
  const [state, action, pending] = useActionState<SignupState, FormData>(submitSignup, {
    errors: {},
    values: {},
  })
  const v = state.values
  const e = state.errors

  const [camperChoice, setCamperChoice] = useState<string>(
    v.camper || (campers[0] ? String(campers[0].id) : 'new'),
  )
  const [firstName, setFirstName] = useState(v.firstName ?? '')
  const existing = campers.find((c) => String(c.id) === camperChoice)
  const childName = existing?.name.split(' ')[0] || firstName || t.thisChild

  // Values for the camper-specific fields: what was typed last time, else the saved camper.
  const pick = (k: keyof CamperOption) => (v.camper === camperChoice && v[k] !== undefined ? v[k] : existing?.[k] ?? v[k] ?? '')

  const err = (k: string) =>
    e[k] ? (
      <p className="field-error" id={`${k}-error`}>
        {e[k]}
      </p>
    ) : null
  const aria = (k: string, hint?: string) => ({
    'aria-invalid': e[k] ? true : undefined,
    'aria-describedby': [e[k] ? `${k}-error` : '', hint ?? ''].filter(Boolean).join(' ') || undefined,
  })

  return (
    <form
      action={action}
      // React empties a form after its `action` runs, which put the "who is coming" list back on the
      // family's first child after a mistake. Sending it ourselves keeps every answer as it was.
      onSubmit={(ev) => {
        ev.preventDefault()
        const data = new FormData(ev.currentTarget)
        startTransition(() => action(data))
      }}
      className="signup"
      noValidate
    >
      <input type="hidden" name="locale" value={locale} />

      {state.formError && (
        <p className="form-error" role="alert">
          {state.formError}
        </p>
      )}

      <fieldset className="step">
        <legend>
          <span className="step-num">1</span>
          {t.stepCamp}
        </legend>
        {err('campId')}
        <div className="camp-options">
          {camps.map((c) => {
            const full = c.spotsLeft === 0
            return (
              <label key={c.id} className={`camp-option${full || c.started ? ' is-full' : ''}`}>
                <input
                  type="radio"
                  name="campId"
                  value={c.id}
                  defaultChecked={(v.campId || initialCampId) === String(c.id)}
                  disabled={full || c.started}
                  required
                />
                <span className="camp-option-body">
                  <span className="camp-option-name">{c.name}</span>
                  <span className="camp-option-meta">{c.dates}</span>
                  {c.hours && <span className="camp-option-meta nowrap">{c.hours}</span>}
                  {c.ages && <span className="camp-option-meta">{c.ages}</span>}
                </span>
                <span className="camp-option-side">
                  {c.fee != null && <span className="camp-option-fee">${c.fee}</span>}
                  {c.started ? (
                    <span className="camp-option-spots">{t.started}</span>
                  ) : (
                    c.spotsLeft != null && (
                      <span className="camp-option-spots">{full ? t.full : fill(t.spotsLeft, { n: c.spotsLeft })}</span>
                    )
                  )}
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <fieldset className="step">
        <legend>
          <span className="step-num">2</span>
          {t.stepCamper}
        </legend>
        {campers.length > 0 && (
          <div className="field">
            <label htmlFor="camper">{t.existingCamper}</label>
            <select
              id="camper"
              name="camper"
              value={camperChoice}
              onChange={(ev) => setCamperChoice(ev.target.value)}
              {...aria('camper')}
            >
              {campers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
              <option value="new">{t.newCamper}</option>
            </select>
            {err('camper')}
          </div>
        )}
        {campers.length === 0 && <input type="hidden" name="camper" value="new" />}

        {camperChoice === 'new' && (
          <div className="grid-2">
            <div className="field">
              <label htmlFor="firstName">{t.firstName}</label>
              <input
                id="firstName"
                name="firstName"
                autoComplete="off"
                defaultValue={v.firstName}
                onChange={(ev) => setFirstName(ev.target.value)}
                {...aria('firstName')}
              />
              {err('firstName')}
            </div>
            <div className="field">
              <label htmlFor="lastName">{t.lastName}</label>
              <input id="lastName" name="lastName" autoComplete="off" defaultValue={v.lastName} {...aria('lastName')} />
              {err('lastName')}
            </div>
            <div className="field">
              <label htmlFor="dateOfBirth">{t.dateOfBirth}</label>
              <input
                id="dateOfBirth"
                name="dateOfBirth"
                type="date"
                defaultValue={v.dateOfBirth}
                {...aria('dateOfBirth')}
              />
              {err('dateOfBirth')}
            </div>
          </div>
        )}

        <div key={camperChoice}>
          <div className="field">
            <label htmlFor="allergies">{t.allergies}</label>
            <p className="hint" id="allergies-hint">
              {t.allergiesHint}
            </p>
            <textarea id="allergies" name="allergies" rows={2} defaultValue={pick('allergies')} aria-describedby="allergies-hint" />
          </div>
          <div className="field">
            <label htmlFor="medical">{t.medical}</label>
            <textarea id="medical" name="medical" rows={2} defaultValue={pick('medical')} />
          </div>
          <div className="field">
            <label htmlFor="supportNeeds">{t.supportNeeds}</label>
            <p className="hint" id="support-hint">
              {t.supportNeedsHint}
            </p>
            <textarea
              id="supportNeeds"
              name="supportNeeds"
              rows={2}
              defaultValue={pick('supportNeeds')}
              aria-describedby="support-hint"
            />
          </div>
        </div>
      </fieldset>

      <fieldset className="step">
        <legend>
          <span className="step-num">3</span>
          {t.stepContacts}
        </legend>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="guardianName">{t.guardianName}</label>
            <input
              id="guardianName"
              name="guardianName"
              autoComplete="name"
              defaultValue={v.guardianName ?? guardian.name}
              {...aria('guardianName')}
            />
            {err('guardianName')}
          </div>
          <div className="field">
            <label htmlFor="guardianPhone">{t.guardianPhone}</label>
            <input
              id="guardianPhone"
              name="guardianPhone"
              type="tel"
              autoComplete="tel"
              defaultValue={v.guardianPhone ?? guardian.phone}
              {...aria('guardianPhone')}
            />
            {err('guardianPhone')}
          </div>
        </div>
        <p className="hint" id="emergency-hint">
          {t.emergencyHint}
        </p>
        <div className="grid-3" key={`ec-${camperChoice}`}>
          <div className="field">
            <label htmlFor="emergencyName">{t.emergencyName}</label>
            <input
              id="emergencyName"
              name="emergencyName"
              defaultValue={pick('emergencyName')}
              {...aria('emergencyName', 'emergency-hint')}
            />
            {err('emergencyName')}
          </div>
          <div className="field">
            <label htmlFor="emergencyRelationship">{t.emergencyRelationship}</label>
            <input id="emergencyRelationship" name="emergencyRelationship" defaultValue={pick('emergencyRelationship')} />
          </div>
          <div className="field">
            <label htmlFor="emergencyPhone">{t.emergencyPhone}</label>
            <input
              id="emergencyPhone"
              name="emergencyPhone"
              type="tel"
              defaultValue={pick('emergencyPhone')}
              {...aria('emergencyPhone')}
            />
            {err('emergencyPhone')}
          </div>
        </div>
      </fieldset>

      <fieldset className="step">
        <legend>
          <span className="step-num">4</span>
          {t.stepConsent}
        </legend>
        <p className="hint">{t.consentIntro}</p>
        {(['photos', 'video'] as const).map((k) => (
          <fieldset key={k} className="yesno" {...aria(k)}>
            <legend>{fill(k === 'photos' ? t.photoQuestion : t.videoQuestion, { name: childName })}</legend>
            <label>
              <input type="radio" name={k} value="yes" defaultChecked={v[k] === 'yes'} /> {t.yes}
            </label>
            <label>
              <input type="radio" name={k} value="no" defaultChecked={v[k] === 'no'} /> {t.no}
            </label>
            {err(k)}
          </fieldset>
        ))}
      </fieldset>

      <fieldset className="step">
        <legend>
          <span className="step-num">5</span>
          {t.stepWaiver}
        </legend>
        <div className="waiver" tabIndex={0} role="region" aria-label={t.stepWaiver}>
          {waiverParagraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        <label className="check">
          <input type="checkbox" name="waiverAgree" defaultChecked={v.waiverAgree === 'on'} {...aria('waiverAgree')} />
          <span>{t.waiverAgree}</span>
        </label>
        {err('waiverAgree')}
        <div className="field">
          <label htmlFor="waiverName">{t.waiverName}</label>
          <input
            id="waiverName"
            name="waiverName"
            autoComplete="name"
            className="signature"
            defaultValue={v.waiverName}
            {...aria('waiverName')}
          />
          {err('waiverName')}
        </div>
      </fieldset>

      <div className="submit-row">
        <p className="hint">{t.payIntro}</p>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? t.submitting : t.submit}
        </button>
      </div>
    </form>
  )
}
