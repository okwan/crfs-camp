'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useCallback, useEffect, useRef, useState, useTransition } from 'react'

import type { Locale } from '@/i18n/config'
import { fill } from '@/i18n/signup'
import type { ProfileDictionary } from '@/i18n/profile'
import type { StarDictionary } from '@/i18n/star'
import { Stage3D } from '@/components/three/Stage3D'
import { KidThumb } from '@/star/KidThumb'
import { PlayIcon, PlayStage } from '@/star/play/PlayButton'
import { BACKDROPS, StarPortrait, type Crop } from '@/star/StarPortrait'
import {
  ACCESSORIES,
  BODIES,
  DEFAULT_CHOICES,
  EFFECTS,
  EYES,
  FUN_FACTS,
  HAIR_COLOURS,
  HAIR_STYLES,
  MOUTHS,
  MOVES,
  OUTFIT_COLOURS,
  OUTFIT_STYLES,
  PATTERNS,
  PERFORMER_TYPES,
  SKIN_TONES,
  SLIDER_MAX,
  STAGES,
  cleanCreatorName,
  randomLook,
  type StarChoices,
} from '@/star/options'
import { withoutLocked } from '@/star/unlocks'

import { saveProfile } from '../../account/kids/actions'

import { generateStar, submitStar, type GenerateResult } from '../actions'

type Story = Extract<GenerateResult, { ok: true }>
type Opt = { id: string; label: { en: string; zh: string } }
type PickKey = {
  [K in keyof StarChoices]: StarChoices[K] extends string ? K : never
}[keyof StarChoices]
type NumKey = 'skin' | 'hairColour' | 'outfit' | 'accent' | 'eyeSize' | 'blush' | 'glow'

const CONTEST_TABS = ['stage', 'face', 'hair', 'outfit', 'extras', 'story'] as const
// A child's own star has no story: its last tab is a little about them.
const PROFILE_TABS = ['stage', 'face', 'hair', 'outfit', 'extras', 'me'] as const
type Tab = (typeof CONTEST_TABS)[number] | (typeof PROFILE_TABS)[number]

/** A child's own star (their profile), saved to the child instead of entered in the contest. */
export type ProfileMode = {
  camperId: number
  name: string
  /** Item ("accessory:crown") → "Unlocks July 8", for items not open yet. */
  locked: Record<string, string>
  doneHref: string
  p: ProfileDictionary
}

/** Small line icons for the tabs, drawn here so they match the stage. */
const TAB_ICONS: Record<Tab, React.ReactNode> = {
  stage: <path d="M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z" />,
  face: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 14.5c1.9 2 5.1 2 7 0M9 9.5h.01M15 9.5h.01" />
    </>
  ),
  hair: <path d="M4 14c0-6 3.6-10 8-10s8 4 8 10M7 14c1-3 3-5 5-5s4 2 5 5M4 14v5M20 14v5" />,
  outfit: <path d="M8 3l4 3 4-3 5 4-3 4-2-1v11H8V10l-2 1-3-4z" />,
  extras: <path d="M3 18h18M5 18l1-9 4 4 2-7 2 7 4-4 1 9" />,
  story: <path d="M5 4h11l3 3v13H5zM9 10h7M9 14h7M9 18h4" />,
  me: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
}

export function StarBuilder({
  locale,
  t,
  initial,
  starId: initialStarId,
  remaining: initialRemaining,
  theme,
  profile,
  backHref,
}: {
  locale: Locale
  t: StarDictionary
  initial: StarChoices | null
  starId: number | null
  remaining: number
  theme: string | null
  profile?: ProfileMode
  /** Where the phone bar's Back goes. */
  backHref: string
}) {
  const [c, setC] = useState<StarChoices>({
    ...DEFAULT_CHOICES,
    ...(initial ?? {}),
    ...(profile ? { creatorName: profile.name } : {}),
  })
  const TABS: readonly Tab[] = profile ? PROFILE_TABS : CONTEST_TABS
  const router = useRouter()
  const [saved, setSaved] = useState(false)
  const lockOf = (key: string, id: string) => profile?.locked[`${key}:${id}`]
  const [tab, setTab] = useState<Tab>('stage')
  const [pop, setPop] = useState(0)
  const [celebrate, setCelebrate] = useState(0)
  const [story, setStory] = useState<Story | null>(null)
  const [starId, setStarId] = useState<number | null>(initialStarId)
  const [remaining, setRemaining] = useState(initialRemaining)
  const [error, setError] = useState('')
  const [consent, setConsent] = useState(false)
  const [entered, setEntered] = useState(false)
  const [busy, startTransition] = useTransition()
  const nameInput = useRef<HTMLInputElement>(null)
  // Where the 3D star stands, and the move it's dancing.
  const figureAnchor = useRef<HTMLDivElement>(null)
  // The 3D star loads after the page: show a skeleton until it's ready, or the flat picture without WebGL.
  const [view, setView] = useState<'loading' | '3d' | 'flat'>('loading')
  const is3d = view === '3d'
  const onReady = useCallback((ready: boolean) => setView(ready ? '3d' : 'loading'), [])
  useEffect(() => {
    let gl = false
    try {
      const probe = document.createElement('canvas')
      gl = !!(probe.getContext('webgl2') || probe.getContext('webgl'))
    } catch {}
    // No WebGL, or it never got going: fall back to the flat picture.
    const timer = setTimeout(() => setView((v) => (v === 'loading' ? 'flat' : v)), gl ? 15000 : 0)
    return () => clearTimeout(timer)
  }, [])
  const [playing, setPlaying] = useState(false)
  const [dance, setDance] = useState({ move: c.move, n: 0 })
  const play = (move: string) => setDance((d) => ({ move, n: d.n + 1 }))
  const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({})

  const set = <K extends keyof StarChoices>(k: K, v: StarChoices[K]) => {
    setC((prev) => ({ ...prev, [k]: v }))
    if (k === 'move') play(String(v))
    else setPop((n) => n + 1)
  }
  const name = cleanCreatorName(c.creatorName)
  const L = (o: Opt) => o.label[locale]

  const errorText = (e: string) =>
    ({ closed: t.errClosed, limit: t.errLimit, invalid: t.errInvalid, auth: t.errAuth })[e] ??
    t.errGeneric

  const save = () =>
    startTransition(async () => {
      if (!profile) return
      setError('')
      try {
        const res = await saveProfile({ camperId: profile.camperId, choices: c })
        if (!res.ok) {
          setError(
            res.error === 'locked' ? profile.p.errLocked : res.error === 'auth' ? profile.p.errAuth : profile.p.errInvalid,
          )
          return
        }
        setSaved(true)
        setCelebrate((n) => n + 1)
        router.push(profile.doneHref)
        router.refresh()
      } catch {
        setError(t.errGeneric)
      }
    })

  const make = () => {
    if (profile) return save()
    if (!name) {
      setTab('story')
      setError(t.nameFirst)
      nameInput.current?.focus()
      return
    }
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
        setPop((n) => n + 1)
        setCelebrate((n) => n + 1)
        play(c.move)
      } catch {
        setError(t.errGeneric)
      }
    })
  }

  const enter = () =>
    startTransition(async () => {
      if (!starId) return
      const res = await submitStar({ starId, consent })
      if (res.ok) setEntered(true)
      else setError(t.errGeneric)
    })

  // ---------- controls ----------

  /** Option tiles that each show a small preview of the star wearing that option. */
  const tiles = (list: readonly Opt[], key: PickKey, crop: Crop, label: string) => (
    <fieldset className="studio-group">
      <legend>{label}</legend>
      <div className={`tiles tiles-${crop}`}>
        {list.map((o) => {
          const lock = lockOf(key, o.id)
          return (
            <button
              key={o.id}
              type="button"
              className={`tile${lock ? ' is-locked' : ''}`}
              aria-pressed={c[key] === o.id}
              disabled={Boolean(lock)}
              onClick={() => set(key, o.id)}
            >
              <KidThumb look={{ ...c, [key]: o.id }} crop={crop} className="tile-preview" />
              <span className="tile-label">{L(o)}</span>
              {lock && <span className="tile-lock">{lock}</span>}
            </button>
          )
        })}
      </div>
    </fieldset>
  )

  /** Word cards, for picks that aren't drawn (moves and fun facts). */
  const cards = (list: readonly Opt[], key: 'move' | 'funFact' | 'body', label: string) => (
    <fieldset className="studio-group">
      <legend>{label}</legend>
      <div className="chips">
        {list.map((o) => {
          const lock = lockOf(key, o.id)
          return (
            <button
              key={o.id}
              type="button"
              className={`chip${lock ? ' is-locked' : ''}`}
              aria-pressed={c[key] === o.id}
              disabled={Boolean(lock)}
              onClick={() => set(key, o.id)}
            >
              {L(o)}
              {lock && <span className="chip-lock"> {lock}</span>}
            </button>
          )
        })}
      </div>
    </fieldset>
  )

  const swatches = (colours: readonly string[], key: NumKey, label: string) => (
    <fieldset className="studio-group">
      <legend>{label}</legend>
      <div className="studio-swatches">
        {colours.map((col, i) => (
          <button
            key={col}
            type="button"
            className="studio-swatch"
            style={{ '--sw': col } as React.CSSProperties}
            aria-pressed={c[key] === i}
            aria-label={`${label} ${i + 1}`}
            onClick={() => set(key, i)}
          />
        ))}
      </div>
    </fieldset>
  )

  const slider = (key: 'eyeSize' | 'blush' | 'glow', label: string, low: string, high: string) => (
    <label className="studio-slider">
      <span className="studio-slider-head">
        <span>{label}</span>
        <span className="studio-slider-pips" aria-hidden="true">
          {Array.from({ length: SLIDER_MAX + 1 }, (_, i) => (
            <span key={i} className={i <= c[key] ? 'on' : undefined} />
          ))}
        </span>
      </span>
      <input
        type="range"
        min={0}
        max={SLIDER_MAX}
        step={1}
        value={c[key]}
        onChange={(e) => set(key, Number(e.target.value))}
        style={{ '--fill': `${(c[key] / SLIDER_MAX) * 100}%` } as React.CSSProperties}
      />
      <span className="studio-slider-ends" aria-hidden="true">
        <span>{low}</span>
        <span>{high}</span>
      </span>
    </label>
  )

  const tabLabel: Record<Tab, string> = {
    stage: t.tabStage,
    face: t.tabFace,
    hair: t.tabHair,
    outfit: t.tabOutfit,
    extras: t.tabExtras,
    story: t.tabStory,
    me: profile?.p.tabMe ?? '',
  }
  const tabIndex = TABS.indexOf(tab)
  const nextTab = TABS[tabIndex + 1]

  const onTabKey = (e: React.KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const next = TABS[(tabIndex + d + TABS.length) % TABS.length]
    setTab(next)
    tabRefs.current[next]?.focus()
  }

  // Opening a tab brings the pick you already made into view in each row of options.
  const panelRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    panel.scrollTop = 0
    for (const tile of panel.querySelectorAll<HTMLElement>('.tile[aria-pressed="true"]')) {
      const row = tile.parentElement!
      row.scrollLeft = tile.offsetLeft - row.offsetLeft - (row.clientWidth - tile.offsetWidth) / 2
    }
  }, [tab])

  const cannotMake = busy || saved || (!profile && remaining <= 0)

  // ---------- phones: a slim bar in place of the site's menu ----------
  const bar = (
    <div className="studio-bar">
      <Link href={backHref} className="studio-back" aria-label={t.back}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </Link>
      <p className="studio-bar-title">{t.title}</p>
      {!story && (
        <button type="button" className="studio-finish" onClick={make} disabled={cannotMake}>
          {t.finish}
        </button>
      )}
    </div>
  )

  /** Said right under the tabs, where it shows whatever is scrolled. */
  const notice = error ? (
    <p className="form-error" role="alert">
      {error}
    </p>
  ) : (
    busy && (
      <p className="studio-busy" role="status">
        {profile ? profile.p.saving : t.generating}
      </p>
    )
  )

  // ---------- the star on its photocard (left, or top on phones) ----------
  const backdrop = BACKDROPS[c.stage === 'auto' ? c.performerType : c.stage] ?? BACKDROPS.dancer
  const cardName = profile ? profile.name : (story?.starName ?? (name ? fill(t.starBy, { name }) : t.yourStar))
  const stage = (
    <div className={`studio-stage${is3d ? ' is-3d' : view === 'loading' ? ' is-loading' : ''}`}>
      <div className="photocard">
        <div
          className="photocard-in"
          style={
            {
              '--card-top': backdrop[0],
              '--card-bottom': backdrop[1],
              '--card-shine': 0.15 + (c.glow / SLIDER_MAX) * 0.7,
            } as React.CSSProperties
          }
        >
          <div className="studio-figure" ref={figureAnchor}>
            <div className="studio-preview" key={pop}>
              <StarPortrait
                look={c}
                animated
                className="studio-portrait"
                title={story?.starName ?? t.yourStar}
              />
            </div>
          </div>
          <div className="studio-plate">
            <span className="studio-plate-name">{cardName}</span>
            {story && <span className="studio-plate-kicker">{fill(t.madeBy, { name })}</span>}
          </div>
        </div>
      </div>
      {/* Play mode has its own stage; drawing both at once would slow phones down. */}
      {!playing && (
        <Stage3D
          variant="studio"
          burst={celebrate}
          hop={pop}
          dance={dance}
          figure={{ look: c }}
          anchor={figureAnchor}
          onReady={onReady}
        />
      )}
      {playing && (
        <PlayStage
          look={c}
          name={story?.starName ?? (name || t.yourStar)}
          locale={locale}
          t={t}
          locked={profile?.locked}
          onClose={() => setPlaying(false)}
        />
      )}
      {story && (
        <p className="studio-catch" aria-hidden="true">
          “{story.catchphrase}”
        </p>
      )}
      <div className="studio-tools">
        {is3d && (
          <button type="button" className="studio-tool" onClick={() => play(c.move)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 18V5l12-2v13" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="18" cy="16" r="3" />
            </svg>
            <span>{t.dance}</span>
          </button>
        )}
        {is3d && (
          <button type="button" className="studio-tool" onClick={() => setPlaying(true)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 7h10a5 5 0 0 1 5 5.6c-.3 2.7-1.3 5.4-3 5.4-1.5 0-2.3-2-3.5-3h-7C7.3 16 6.5 18 5 18c-1.7 0-2.7-2.7-3-5.4A5 5 0 0 1 7 7zM8 10v3M6.5 11.5h3M16 11.5h.01" />
            </svg>
            <span>{t.playTool}</span>
          </button>
        )}
        {!story && (
          <>
            <button
              type="button"
              className="studio-tool"
              onClick={() => {
                setC(profile ? withoutLocked(randomLook(c), profile.locked) : randomLook(c))
                setCelebrate((n) => n + 1)
                play('spin')
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="4" />
                <circle cx="8" cy="8" r="1.4" />
                <circle cx="16" cy="16" r="1.4" />
                <circle cx="12" cy="12" r="1.4" />
                <circle cx="16" cy="8" r="1.4" />
                <circle cx="8" cy="16" r="1.4" />
              </svg>
              <span>{t.random}</span>
            </button>
            <button
              type="button"
              className="studio-tool"
              onClick={() => {
                setC({
                  ...DEFAULT_CHOICES,
                  creatorName: c.creatorName,
                  move: c.move,
                  funFact: c.funFact,
                  detail: c.detail,
                })
                setPop((n) => n + 1)
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5" />
              </svg>
              <span>{t.reset}</span>
            </button>
          </>
        )}
      </div>
      {is3d && <p className="studio-spin-hint">{t.spinHint}</p>}
    </div>
  )

  // ---------- The finished star ----------
  if (story) {
    const bio = locale === 'zh' ? story.bioZh : story.bioEn
    return (
      <div className="studio studio-done">
        {bar}
        {stage}
        <div className="studio-panel">
          <div className="studio-panel-body">
            <h2 className="star-name">{story.starName}</h2>
            {view !== 'flat' && (
              <button type="button" className="cta play-cta" onClick={() => setPlaying(true)}>
                <PlayIcon />
                {t.playWith}
              </button>
            )}
            <p className="star-bio">{bio}</p>

            {!entered ? (
              <>
                <div className="builder-actions">
                  <button
                    type="button"
                    className="btn btn-quiet"
                    onClick={make}
                    disabled={busy || remaining <= 0}
                  >
                    {busy ? t.generating : t.again}
                  </button>
                  <button
                    type="button"
                    className="btn btn-quiet"
                    onClick={() => setStory(null)}
                    disabled={busy}
                  >
                    {t.change}
                  </button>
                </div>
                <p className="hint">
                  {remaining > 0 ? fill(t.left, { n: remaining }) : t.noneLeft}
                </p>

                <section className="enter-box" aria-labelledby="enter-h">
                  <h3 id="enter-h">{t.enterTitle}</h3>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                    />
                    <span>{t.consent}</span>
                  </label>
                  <button type="button" className="cta" onClick={enter} disabled={!consent || busy}>
                    {t.enter}
                  </button>
                </section>
              </>
            ) : (
              <p className="entered" role="status">
                {t.entered} <Link href={`/${locale}/star`}>{t.title}</Link>
              </p>
            )}
            {notice}
          </div>
        </div>
      </div>
    )
  }

  // ---------- The studio ----------
  return (
    <div className="studio">
      {bar}
      {stage}
      <div className="studio-panel">
        <div className="studio-tabs" role="tablist" aria-label={t.title} onKeyDown={onTabKey}>
          {TABS.map((id) => (
            <button
              key={id}
              ref={(el) => {
                tabRefs.current[id] = el
              }}
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-selected={tab === id}
              aria-controls={`panel-${id}`}
              tabIndex={tab === id ? 0 : -1}
              className="studio-tab"
              onClick={() => setTab(id)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {TAB_ICONS[id]}
              </svg>
              <span>{tabLabel[id]}</span>
            </button>
          ))}
        </div>

        {notice}

        <div
          ref={panelRef}
          className="studio-panel-body"
          role="tabpanel"
          id={`panel-${tab}`}
          aria-labelledby={`tab-${tab}`}
        >
          {tab === 'stage' && (
            <>
              {theme && !profile && <p className="studio-theme">{fill(t.theme, { theme })}</p>}
              {tiles(PERFORMER_TYPES, 'performerType', 'full', t.stepType)}
              {tiles(STAGES, 'stage', 'full', t.backdrop)}
              {tiles(EFFECTS, 'effect', 'full', t.effects)}
              {slider('glow', t.glow, t.low, t.high)}
            </>
          )}
          {tab === 'face' && (
            <>
              {cards(BODIES, 'body', t.body)}
              {swatches(SKIN_TONES, 'skin', t.skin)}
              {tiles(EYES, 'eyes', 'face', t.eyes)}
              {slider('eyeSize', t.eyeSize, t.small, t.big)}
              {tiles(MOUTHS, 'mouth', 'face', t.mouth)}
              {slider('blush', t.blush, t.low, t.high)}
            </>
          )}
          {tab === 'hair' && (
            <>
              {tiles(HAIR_STYLES, 'hairStyle', 'head', t.hairStyle)}
              {swatches(HAIR_COLOURS, 'hairColour', t.hairColour)}
            </>
          )}
          {tab === 'outfit' && (
            <>
              {tiles(OUTFIT_STYLES, 'outfitStyle', 'body', t.outfitStyle)}
              {swatches(OUTFIT_COLOURS, 'outfit', t.outfit)}
              {swatches(OUTFIT_COLOURS, 'accent', t.accent)}
              {tiles(PATTERNS, 'pattern', 'body', t.pattern)}
            </>
          )}
          {tab === 'extras' && tiles(ACCESSORIES, 'accessory', 'extra', t.accessory)}
          {tab === 'me' && (
            <>
              {cards(MOVES, 'move', t.stepMove)}
              {cards(FUN_FACTS, 'funFact', t.stepFact)}
            </>
          )}
          {tab === 'story' && (
            <>
              <label className="field">
                <span className="field-label">{t.whoLabel}</span>
                <input
                  ref={nameInput}
                  type="text"
                  value={c.creatorName}
                  maxLength={16}
                  autoComplete="off"
                  onChange={(e) => set('creatorName', e.target.value)}
                />
                <span className="hint">{t.whoHint}</span>
              </label>
              {cards(MOVES, 'move', t.stepMove)}
              {cards(FUN_FACTS, 'funFact', t.stepFact)}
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
        </div>

        <div className="studio-footer">
          {nextTab ? (
            <>
              <button type="button" className="studio-next" onClick={() => setTab(nextTab)}>
                {fill(t.nextTab, { tab: tabLabel[nextTab] })}
              </button>
              <button
                type="button"
                className="studio-skip"
                onClick={make}
                disabled={cannotMake}
              >
                {profile ? profile.p.save : t.generate}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="cta studio-make"
              onClick={make}
              disabled={cannotMake}
            >
              {profile
                ? busy
                  ? profile.p.saving
                  : saved
                    ? profile.p.saved
                    : profile.p.save
                : busy
                  ? t.generating
                  : t.generate}
            </button>
          )}
        </div>
        <p className={`studio-left hint${!profile && remaining <= 0 ? ' is-out' : ''}`}>
          {profile
            ? Object.keys(profile.locked).length > 0 && profile.p.lockedHint
            : remaining > 0
              ? fill(t.left, { n: remaining })
              : t.noneLeft}
        </p>
      </div>
    </div>
  )
}
