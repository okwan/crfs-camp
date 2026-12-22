'use client'

import React, { startTransition, useActionState, useCallback, useEffect, useRef, useState } from 'react'

import { fill, type SignupDictionary } from '@/i18n/signup'
import { fieldName, listNames, MAX_KIDS, money, readSignupForm, totalFee, type SignupAnswers } from '@/signup/form'
import { ageProblem, validBirthday } from '@/signup/validate'

import { submitSignup, type SignupState } from './actions'

export type CampOption = {
  id: number
  name: string
  startDate: string
  minAge: number | null
  maxAge: number | null
  dates: string
  /** Daily hours, like '9:00 a.m. – 1:00 p.m.' */
  hours?: string
  ages: string | null
  fee: number | null
  spotsLeft: number | null
  /** Under way or over, so it can't be chosen. */
  started: boolean
}

export type SavedKid = {
  id: number
  firstName: string
  lastName: string
  dateOfBirth: string
  /** Camps this child already has a ticket for. */
  signedUpFor: number[]
  allergies: string
  medical: string
  supportNeeds: string
}

type Props = {
  locale: string
  t: SignupDictionary
  camps: CampOption[]
  saved: SavedKid[]
  guardian: { name: string; phone: string }
  emergency: { name: string; relationship: string; phone: string }
  waiverParagraphs: string[]
  initialCampId?: number
}

const NO_ANSWERS = readSignupForm(new FormData())

export function SignupForm({ locale, t, camps, saved, guardian, emergency, waiverParagraphs, initialCampId }: Props) {
  const [state, action, pending] = useActionState<SignupState, FormData>(submitSignup, { errors: {} })
  // A problem stops showing once its answer is changed; sending the form checks everything again.
  const [changed, setChanged] = useState<{ since: SignupState; names: string[] }>({ since: state, names: [] })
  const touched = changed.since === state ? changed.names : []
  const e = Object.fromEntries(Object.entries(state.errors).filter(([k]) => !touched.includes(k)))
  const form = useRef<HTMLFormElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)

  // Children being added on this form. A family's first visit starts with one.
  const [added, setAdded] = useState<string[]>(saved.length === 0 ? ['n1'] : [])
  const nextKey = useRef(2)
  // With only one child on the account, that's who is coming.
  const startsTicked = saved.length === 1

  // The boxes hold the answers; this is a reading of them, for everything on the page that follows
  // from them (names in questions, which weeks fit, the total).
  const [answers, setAnswers] = useState<SignupAnswers>(NO_ANSWERS)
  const read = useCallback(() => form.current && setAnswers(readSignupForm(new FormData(form.current))), [])
  useEffect(() => {
    read()
  }, [read, added])

  // After a missed answer, go straight to the first one.
  useEffect(() => {
    if (!state.formError || !form.current) return
    const wrong = form.current.querySelector<HTMLElement>('[aria-invalid="true"]')
    const target = !wrong
      ? form.current.querySelector<HTMLElement>('.form-error')
      : wrong.matches('input, textarea')
        ? wrong
        : (wrong.querySelector<HTMLElement>('input:not(:disabled)') ?? wrong)
    target?.focus({ preventScroll: true })
    ;(wrong?.closest('.field') ?? wrong ?? target)?.scrollIntoView({ block: wrong?.matches('fieldset') ? 'start' : 'center' })
  }, [state])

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

  const addKid = () => {
    const key = `n${nextKey.current++}`
    setAdded((keys) => [...keys, key])
    // Once its card is drawn.
    requestAnimationFrame(() => document.getElementById(fieldName(key, 'firstName'))?.focus())
  }
  const removeKid = (key: string) => {
    setAdded((keys) => keys.filter((k) => k !== key))
    requestAnimationFrame(() => addButton.current?.focus())
  }

  const cards: { key: string; saved?: SavedKid }[] = [
    ...saved.map((s) => ({ key: `s${s.id}`, saved: s })),
    ...added.map((key) => ({ key })),
  ]
  const nameOf = (key: string) =>
    cards.find((c) => c.key === key)?.saved?.firstName || answers.kids.find((k) => k.key === key)?.firstName || ''
  const names = answers.kids.map((k) => nameOf(k.key))
  const picks = answers.kids.flatMap((k) =>
    camps.filter((c) => k.campIds.includes(c.id)).map((c) => ({ key: k.key, name: nameOf(k.key) || t.newKid, camp: c })),
  )
  const total = totalFee(picks.map((p) => p.camp.fee))

  const kidCard = ({ key, saved: kid }: (typeof cards)[number]) => {
    const f = (field: string) => fieldName(key, field)
    const mine = answers.kids.find((k) => k.key === key)
    const coming = !kid || (mine ? true : answers === NO_ANSWERS && startsTicked)
    const name = nameOf(key) || t.thisChild
    const dob = kid?.dateOfBirth ?? (mine?.dateOfBirth && validBirthday(mine.dateOfBirth) ? `${mine.dateOfBirth}T00:00:00.000Z` : null)
    return (
      <div key={key} className={`kid-form${coming ? ' is-coming' : ''}`}>
        {kid ? (
          <label className="kid-form-head">
            <input type="checkbox" name="kid" value={key} defaultChecked={startsTicked} />
            <span>
              {kid.firstName} {kid.lastName}
            </span>
          </label>
        ) : (
          <div className="kid-form-head">
            <input type="hidden" name="kid" value={key} />
            <h3>{nameOf(key) || t.newKid}</h3>
            {cards.length > 1 && (
              <button
                type="button"
                className="kid-form-remove"
                aria-label={fill(t.removeKidNamed, { name: nameOf(key) || t.newKid })}
                onClick={() => removeKid(key)}
              >
                {t.removeKid}
              </button>
            )}
          </div>
        )}

        {/* Kept in the page while unticked, so a slip of the finger doesn't lose what was typed. */}
        <div className="kid-form-body" hidden={!coming}>
          {!kid && (
            <div className="grid-3">
              <div className="field">
                <label htmlFor={f('firstName')}>{t.firstName}</label>
                <input id={f('firstName')} name={f('firstName')} autoComplete="off" {...aria(f('firstName'))} />
                {err(f('firstName'))}
              </div>
              <div className="field">
                <label htmlFor={f('lastName')}>{t.lastName}</label>
                <input id={f('lastName')} name={f('lastName')} autoComplete="off" {...aria(f('lastName'))} />
                {err(f('lastName'))}
              </div>
              <div className="field">
                <label htmlFor={f('dateOfBirth')}>{t.dateOfBirth}</label>
                <input id={f('dateOfBirth')} name={f('dateOfBirth')} type="date" {...aria(f('dateOfBirth'))} />
                {err(f('dateOfBirth'))}
              </div>
            </div>
          )}

          <fieldset className="weeks" {...aria(f('camps'))}>
            <legend>{fill(t.weeksFor, { name })}</legend>
            {err(f('camps'))}
            <div className="camp-options">
              {camps.map((c) => {
                const picked = mine?.campIds.includes(c.id) ?? false
                const already = kid?.signedUpFor.includes(c.id) ?? false
                const full = c.spotsLeft === 0
                const age = dob ? ageProblem(c, dob) : null
                const closed = already || c.started || full || age != null
                const startsPicked = c.id === initialCampId && !already && !c.started && !full && (!kid || age == null)
                const note = already
                  ? t.alreadyIn
                  : c.started
                    ? t.started
                    : full
                      ? t.full
                      : age != null
                        ? fill(t.willBe, { name, age })
                        : c.spotsLeft != null
                          ? fill(t.spotsLeft, { n: c.spotsLeft })
                          : null
                return (
                  <label key={c.id} className={`camp-option${closed ? ' is-full' : ''}`}>
                    <input
                      type="checkbox"
                      name={f('camps')}
                      value={c.id}
                      defaultChecked={startsPicked}
                      // A week that's already ticked stays changeable: a disabled box would drop out silently.
                      disabled={closed && !picked && !startsPicked}
                    />
                    <span className="camp-option-body">
                      <span className="camp-option-name">{c.name}</span>
                      <span className="camp-option-meta">{c.dates}</span>
                      {c.hours && <span className="camp-option-meta nowrap">{c.hours}</span>}
                      {c.ages && <span className="camp-option-meta">{c.ages}</span>}
                    </span>
                    <span className="camp-option-side">
                      {c.fee != null && <span className="camp-option-fee">{money(c.fee)}</span>}
                      {note && <span className="camp-option-spots">{note}</span>}
                    </span>
                  </label>
                )
              })}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor={f('allergies')}>{t.allergies}</label>
            <p className="hint" id={f('allergies-hint')}>
              {t.allergiesHint}
            </p>
            <textarea id={f('allergies')} name={f('allergies')} rows={2} defaultValue={kid?.allergies} aria-describedby={f('allergies-hint')} />
          </div>
          <div className="field">
            <label htmlFor={f('medical')}>{t.medical}</label>
            <textarea id={f('medical')} name={f('medical')} rows={2} defaultValue={kid?.medical} />
          </div>
          <div className="field">
            <label htmlFor={f('supportNeeds')}>{t.supportNeeds}</label>
            <p className="hint" id={f('support-hint')}>
              {t.supportNeedsHint}
            </p>
            <textarea
              id={f('supportNeeds')}
              name={f('supportNeeds')}
              rows={2}
              defaultValue={kid?.supportNeeds}
              aria-describedby={f('support-hint')}
            />
          </div>

          <p className="hint">{t.consentIntro}</p>
          {(['photos', 'video'] as const).map((k) => (
            <fieldset key={k} className="yesno" {...aria(f(k))}>
              <legend>{fill(k === 'photos' ? t.photoQuestion : t.videoQuestion, { name })}</legend>
              <label>
                <input type="radio" name={f(k)} value="yes" /> {t.yes}
              </label>
              <label>
                <input type="radio" name={f(k)} value="no" /> {t.no}
              </label>
              {err(f(k))}
            </fieldset>
          ))}
        </div>
      </div>
    )
  }

  return (
    <form
      ref={form}
      action={action}
      // React empties a form after its `action` runs, which lost everything typed after a mistake.
      // Sending it ourselves keeps every answer as it was.
      onSubmit={(ev) => {
        ev.preventDefault()
        const data = new FormData(ev.currentTarget)
        startTransition(() => action(data))
      }}
      onChange={(ev) => {
        read()
        const { name } = ev.target as unknown as HTMLInputElement
        const field = name === 'kid' ? 'kids' : name
        if (e[field]) setChanged({ since: state, names: [...touched, field] })
      }}
      className="signup"
      noValidate
    >
      <input type="hidden" name="locale" value={locale} />

      {state.formError && (
        <p className="form-error" role="alert" tabIndex={-1}>
          {state.formError}
        </p>
      )}

      <fieldset className="step" {...aria('kids', 'kids-hint')}>
        <legend>
          <span className="step-num">1</span>
          {t.stepCamper}
        </legend>
        {saved.length > 0 && (
          <p className="hint" id="kids-hint">
            {t.stepCamperHint}
          </p>
        )}
        {err('kids')}
        <div className="kid-forms">{cards.map(kidCard)}</div>
        {answers.kids.length < MAX_KIDS && (
          <button ref={addButton} type="button" className="btn btn-quiet btn-inline" onClick={addKid}>
            + {t.addKid}
          </button>
        )}
      </fieldset>

      <fieldset className="step">
        <legend>
          <span className="step-num">2</span>
          {t.stepContacts}
        </legend>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="guardianName">{t.guardianName}</label>
            <input id="guardianName" name="guardianName" autoComplete="name" defaultValue={guardian.name} {...aria('guardianName')} />
            {err('guardianName')}
          </div>
          <div className="field">
            <label htmlFor="guardianPhone">{t.guardianPhone}</label>
            <input id="guardianPhone" name="guardianPhone" type="tel" autoComplete="tel" defaultValue={guardian.phone} {...aria('guardianPhone')} />
            {err('guardianPhone')}
          </div>
        </div>
        <p className="hint" id="emergency-hint">
          {t.emergencyHint}
        </p>
        <div className="grid-3">
          <div className="field">
            <label htmlFor="emergencyName">{t.emergencyName}</label>
            <input id="emergencyName" name="emergencyName" autoComplete="off" defaultValue={emergency.name} {...aria('emergencyName', 'emergency-hint')} />
            {err('emergencyName')}
          </div>
          <div className="field">
            <label htmlFor="emergencyRelationship">{t.emergencyRelationship}</label>
            <input id="emergencyRelationship" name="emergencyRelationship" autoComplete="off" defaultValue={emergency.relationship} />
          </div>
          <div className="field">
            <label htmlFor="emergencyPhone">{t.emergencyPhone}</label>
            <input id="emergencyPhone" name="emergencyPhone" type="tel" autoComplete="off" defaultValue={emergency.phone} {...aria('emergencyPhone')} />
            {err('emergencyPhone')}
          </div>
        </div>
      </fieldset>

      <fieldset className="step">
        <legend>
          <span className="step-num">3</span>
          {t.stepWaiver}
        </legend>
        <div className="waiver" tabIndex={0} role="region" aria-label={t.stepWaiver}>
          {waiverParagraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        <div className="field">
          <label className="check">
            <input type="checkbox" name="waiverAgree" {...aria('waiverAgree')} />
            <span>{fill(t.waiverAgree, { names: names.length > 0 && names.every(Boolean) ? listNames(names, locale) : t.everyKid })}</span>
          </label>
          {err('waiverAgree')}
        </div>
        <div className="field">
          <label htmlFor="waiverName">{t.waiverName}</label>
          <input id="waiverName" name="waiverName" autoComplete="name" className="signature" {...aria('waiverName')} />
          {err('waiverName')}
        </div>
      </fieldset>

      <section className="submit-row" aria-labelledby="summary-heading">
        <h2 id="summary-heading">{t.summaryTitle}</h2>
        {picks.length === 0 ? (
          <p className="hint">{t.summaryEmpty}</p>
        ) : (
          <ul className="signup-summary">
            {picks.map((p) => (
              <li key={`${p.key}-${p.camp.id}`}>
                <span>
                  <strong>{p.name}</strong> {p.camp.name}
                  <span className="camp-option-meta"> {p.camp.dates}</span>
                </span>
                {p.camp.fee != null && <span className="camp-option-fee">{money(p.camp.fee)}</span>}
              </li>
            ))}
            {total != null && (
              <li className="signup-total" aria-live="polite">
                <span>{t.total}</span>
                <span>{money(total)}</span>
              </li>
            )}
          </ul>
        )}
        <p className="hint">{t.payIntro}</p>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? t.submitting : t.submit}
        </button>
      </section>
    </form>
  )
}
