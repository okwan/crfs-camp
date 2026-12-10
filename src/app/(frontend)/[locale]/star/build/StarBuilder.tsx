'use client'

import Link from 'next/link'
import React, { useState, useTransition } from 'react'

import type { Locale } from '@/i18n/config'
import { fill } from '@/i18n/signup'
import type { StarDictionary } from '@/i18n/star'
import { StarPortrait } from '@/star/StarPortrait'
import {
  ACCESSORIES,
  DEFAULT_CHOICES,
  FUN_FACTS,
  HAIR_COLOURS,
  HAIR_STYLES,
  MOVES,
  OUTFIT_COLOURS,
  PERFORMER_TYPES,
  SKIN_TONES,
  cleanCreatorName,
  type StarChoices,
} from '@/star/options'

import { generateStar, submitStar, type GenerateResult } from '../actions'

type Story = Extract<GenerateResult, { ok: true }>

const STEPS = ['who', 'type', 'look', 'outfit', 'move', 'fact'] as const

export function StarBuilder({
  locale,
  t,
  initial,
  starId: initialStarId,
  remaining: initialRemaining,
  theme,
}: {
  locale: Locale
  t: StarDictionary
  initial: StarChoices | null
  starId: number | null
  remaining: number
  theme: string | null
}) {
  const [c, setC] = useState<StarChoices>(initial ?? DEFAULT_CHOICES)
  const [step, setStep] = useState(0)
  const [story, setStory] = useState<Story | null>(null)
  const [starId, setStarId] = useState<number | null>(initialStarId)
  const [remaining, setRemaining] = useState(initialRemaining)
  const [error, setError] = useState('')
  const [consent, setConsent] = useState(false)
  const [entered, setEntered] = useState(false)
  const [busy, startTransition] = useTransition()

  const set = <K extends keyof StarChoices>(k: K, v: StarChoices[K]) => setC((prev) => ({ ...prev, [k]: v }))
  const nameOk = cleanCreatorName(c.creatorName).length > 0

  const errorText = (e: string) =>
    ({ closed: t.errClosed, limit: t.errLimit, invalid: t.errInvalid, auth: t.errAuth })[e] ?? t.errGeneric

  const make = () =>
    startTransition(async () => {
      setError('')
      try {
        const res = await generateStar({ choices: c, starId })
        if (!res.ok) {
          setError(errorText(res.error))
          if (res.error === 'limit') setRemaining(0)
          return
        }
        setStory(res)
        setStarId(res.id)
        setRemaining(res.remaining)
        setEntered(false)
        setConsent(false)
      } catch {
        setError(t.errGeneric)
      }
    })

  const enter = () =>
    startTransition(async () => {
      if (!starId) return
      const res = await submitStar({ starId, consent })
      if (res.ok) setEntered(true)
      else setError(t.errGeneric)
    })

  const card = <T extends { id: string; label: { en: string; zh: string } }>(
    list: readonly T[],
    key: 'performerType' | 'hairStyle' | 'accessory' | 'move' | 'funFact',
    big = false,
  ) => (
    <div className={`cards${big ? ' cards-big' : ''}`} role="group">
      {list.map((o) => (
        <button
          key={o.id}
          type="button"
          className="pick-card"
          aria-pressed={c[key] === o.id}
          onClick={() => set(key, o.id)}
        >
          {o.label[locale]}
        </button>
      ))}
    </div>
  )

  const swatches = (colours: readonly string[], key: 'skin' | 'hairColour' | 'outfit' | 'accent', label: string) => (
    <div className="swatches" role="group" aria-label={label}>
      {colours.map((col, i) => (
        <button
          key={col}
          type="button"
          className="swatch"
          style={{ background: col }}
          aria-pressed={c[key] === i}
          aria-label={`${label} ${i + 1}`}
          onClick={() => set(key, i)}
        />
      ))}
    </div>
  )

  const portrait = (
    <div className="builder-stage">
      <StarPortrait look={c} className="builder-portrait" title={story?.starName} />
      {story && (
        <p className="builder-catch" aria-hidden="true">
          “{story.catchphrase}”
        </p>
      )}
    </div>
  )

  // ---------- The finished star ----------
  if (story) {
    const bio = locale === 'zh' ? story.bioZh : story.bioEn
    return (
      <div className="builder">
        {portrait}
        <div className="builder-panel">
          <p className="builder-made">{fill(t.madeBy, { name: cleanCreatorName(c.creatorName) })}</p>
          <h2 className="star-name">{story.starName}</h2>
          <p className="star-bio">{bio}</p>

          {!entered ? (
            <>
              <div className="builder-actions">
                <button type="button" className="btn btn-quiet" onClick={make} disabled={busy || remaining <= 0}>
                  {busy ? t.generating : t.again}
                </button>
                <button type="button" className="btn btn-quiet" onClick={() => setStory(null)} disabled={busy}>
                  {t.change}
                </button>
              </div>
              <p className="hint">{remaining > 0 ? fill(t.left, { n: remaining }) : t.noneLeft}</p>

              <section className="enter-box" aria-labelledby="enter-h">
                <h3 id="enter-h">{t.enterTitle}</h3>
                <label className="check">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                  <span>{t.consent}</span>
                </label>
                <button type="button" className="cta" onClick={enter} disabled={!consent || busy}>
                  {t.enter}
                </button>
              </section>
            </>
          ) : (
            <p className="entered" role="status">
              {t.entered} <Link href={`/${locale}/star`}>{t.title} →</Link>
            </p>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
    )
  }

  // ---------- Building, one step at a time ----------
  const current = STEPS[step]
  const titles = {
    who: t.stepWho,
    type: t.stepType,
    look: t.stepLook,
    outfit: t.stepOutfit,
    move: t.stepMove,
    fact: t.stepFact,
  }
  const last = step === STEPS.length - 1

  return (
    <div className="builder">
      {portrait}
      <div className="builder-panel">
        <p className="builder-step">{fill(t.stepOf, { i: step + 1, n: STEPS.length })}</p>
        <div className="builder-dots" aria-hidden="true">
          {STEPS.map((s, i) => (
            <span key={s} className={i <= step ? 'is-on' : undefined} />
          ))}
        </div>
        <h2 className="builder-title">{titles[current]}</h2>
        {theme && current === 'who' && <p className="hint">{fill(t.theme, { theme })}</p>}

        {current === 'who' && (
          <label className="field">
            <span className="field-label">{t.whoLabel}</span>
            <input
              type="text"
              value={c.creatorName}
              maxLength={16}
              autoComplete="off"
              onChange={(e) => set('creatorName', e.target.value)}
            />
            <span className="hint">{t.whoHint}</span>
          </label>
        )}
        {current === 'type' && card(PERFORMER_TYPES, 'performerType', true)}
        {current === 'look' && (
          <>
            <h3 className="pick-label">{t.skin}</h3>
            {swatches(SKIN_TONES, 'skin', t.skin)}
            <h3 className="pick-label">{t.hairStyle}</h3>
            {card(HAIR_STYLES, 'hairStyle')}
            <h3 className="pick-label">{t.hairColour}</h3>
            {swatches(HAIR_COLOURS, 'hairColour', t.hairColour)}
          </>
        )}
        {current === 'outfit' && (
          <>
            <h3 className="pick-label">{t.outfit}</h3>
            {swatches(OUTFIT_COLOURS, 'outfit', t.outfit)}
            <h3 className="pick-label">{t.accent}</h3>
            {swatches(OUTFIT_COLOURS, 'accent', t.accent)}
            <h3 className="pick-label">{t.accessory}</h3>
            {card(ACCESSORIES, 'accessory')}
          </>
        )}
        {current === 'move' && card(MOVES, 'move', true)}
        {current === 'fact' && (
          <>
            {card(FUN_FACTS, 'funFact', true)}
            <label className="field builder-detail">
              <span className="field-label">{t.detail}</span>
              <input
                type="text"
                value={c.detail}
                maxLength={60}
                autoComplete="off"
                onChange={(e) => set('detail', e.target.value)}
              />
              <span className="hint">{t.detailHint}</span>
            </label>
          </>
        )}

        <div className="builder-nav">
          {step > 0 && (
            <button type="button" className="btn btn-quiet" onClick={() => setStep(step - 1)} disabled={busy}>
              {t.back}
            </button>
          )}
          {!last ? (
            <button
              type="button"
              className="btn btn-primary btn-inline"
              onClick={() => setStep(step + 1)}
              disabled={current === 'who' && !nameOk}
            >
              {t.next}
            </button>
          ) : (
            <button type="button" className="cta" onClick={make} disabled={busy || remaining <= 0}>
              {busy ? t.generating : t.generate}
            </button>
          )}
        </div>
        {last && <p className="hint">{remaining > 0 ? fill(t.left, { n: remaining }) : t.noneLeft}</p>}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
