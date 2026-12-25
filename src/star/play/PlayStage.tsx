'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'

import { createPlayScene, type PlayScene } from '@/components/three/playScene'
import type { Locale } from '@/i18n/config'
import { fill } from '@/i18n/signup'
import type { StarDictionary } from '@/i18n/star'
import { MOVES, type StarChoices } from '@/star/options'
import { BACKDROPS } from '@/star/StarPortrait'

import { createMusic, musicWanted, rememberMusic, type Music } from './music'
import { PER_ROUND } from './world'

export type PlayProps = {
  look: StarChoices
  /** Shown in lights on the stage's big screen. */
  name: string
  locale: Locale
  t: StarDictionary
  /** Dance → "Unlocks July 8", for a child's own star. */
  locked?: Record<string, string>
}

const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
}

/**
 * Play mode, full screen: walk the star around a stage with the stick, the arrow keys or by
 * tapping where to go, jump, collect floating stars, and dance any dance.
 */
export default function PlayStage({ look, name, locale, t, locked = {}, onClose }: PlayProps & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const knob = useRef<HTMLSpanElement>(null)
  const scene = useRef<PlayScene | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [got, setGot] = useState(0)
  const [dance, setDance] = useState<string | null>(null)
  const [moved, setMoved] = useState(false)
  const music = useRef<Music | null>(null)
  const [sound, setSound] = useState(musicWanted) // only ever drawn in the browser

  useEffect(() => {
    const d = dialog.current
    if (d && !d.open) d.showModal()
    host.current?.focus()
    try {
      scene.current = createPlayScene(host.current!, {
        look,
        name,
        move: look.move,
        beat: () => music.current?.beat() ?? null,
        onReady: () => {
          setState('ready')
          music.current?.set(musicWanted())
        },
        onCount: setGot,
        onDance: setDance,
      })
    } catch {
      queueMicrotask(() => setState('failed')) // no WebGL here
    }
    return () => {
      scene.current?.dispose()
      scene.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the star doesn't change while playing
  }, [])

  // ---------- music ----------
  useEffect(() => {
    const m = (music.current = createMusic())
    const wake = () => m.wake()
    const away = () => m.hide(document.hidden)
    // Phones only allow sound after a finger lifts or a key is pressed.
    const taps = ['pointerup', 'touchend', 'click', 'keydown'] as const
    for (const e of taps) window.addEventListener(e, wake, true)
    document.addEventListener('visibilitychange', away)
    return () => {
      for (const e of taps) window.removeEventListener(e, wake, true)
      document.removeEventListener('visibilitychange', away)
      m.dispose()
      music.current = null
    }
  }, [])
  const toggleSound = () => {
    rememberMusic(!sound)
    music.current?.set(!sound)
    setSound(!sound)
  }

  // ---------- keys ----------
  useEffect(() => {
    const down = new Set<string>()
    const push = () => {
      let [x, z] = [0, 0]
      for (const k of down) [x, z] = [x + KEYS[k][0], z + KEYS[k][1]]
      scene.current?.steer(x, z)
    }
    const onDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (KEYS[e.code]) {
        e.preventDefault()
        down.add(e.code)
        setMoved(true)
        push()
      } else if (e.code === 'Space' && !(e.target as Element).closest?.('button')) {
        e.preventDefault()
        scene.current?.jump()
      }
    }
    const onUp = (e: KeyboardEvent) => {
      if (down.delete(e.code)) push()
    }
    const letGo = () => {
      down.clear()
      push()
    }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', letGo)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', letGo)
    }
  }, [])

  // ---------- the stick ----------
  const held = useRef<number | null>(null)
  const steerFrom = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const reach = r.width / 2 - 18
    let x = (e.clientX - r.left - r.width / 2) / reach
    let y = (e.clientY - r.top - r.height / 2) / reach
    const far = Math.hypot(x, y)
    if (far > 1) [x, y] = [x / far, y / far]
    if (knob.current) knob.current.style.translate = `${x * reach}px ${y * reach}px`
    scene.current?.steer(x, y)
    setMoved(true)
  }, [])
  const release = (e: React.PointerEvent) => {
    if (held.current !== e.pointerId) return
    held.current = null
    if (knob.current) knob.current.style.translate = ''
    scene.current?.steer(0, 0)
  }

  // The star's own move comes first, and dances that haven't unlocked yet come last.
  const rank = (id: string) => (id === look.move ? 0 : locked[`move:${id}`] ? 2 : 1)
  const dances = [...MOVES].sort((a, b) => rank(a.id) - rank(b.id))
  const backdrop = BACKDROPS[look.stage === 'auto' ? look.performerType : look.stage] ?? BACKDROPS.dancer
  const ready = state === 'ready'

  return (
    <dialog
      ref={dialog}
      className="play"
      aria-label={t.playTitle}
      onClose={onClose}
      style={{ '--play-bottom': backdrop[1] } as React.CSSProperties}
    >
      <div className="play-bar">
        <button type="button" className="play-done" onClick={() => dialog.current?.close()}>
          {t.playDone}
        </button>
        {ready && (
          <p className="play-count" role="status">
            <span aria-hidden="true">★ </span>
            {got === PER_ROUND ? t.playAll : fill(t.playCount, { n: got, total: PER_ROUND })}
          </p>
        )}
        {ready && (
          <button type="button" className="play-sound" aria-label={t.playMusic} aria-pressed={sound} onClick={toggleSound}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
              <path d={sound ? 'M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11' : 'M15.8 9.5l5 5M20.8 9.5l-5 5'} />
            </svg>
          </button>
        )}
      </div>

      <div className="play-area">
        <div
          ref={host}
          className="play-stage"
          tabIndex={0}
          role="application"
          aria-label={t.playStage}
          data-ready={ready ? '' : undefined}
          onPointerDown={(e) => {
            if (e.button !== 0) return
            scene.current?.walkTo(e.clientX, e.clientY)
            setMoved(true)
          }}
        />
        {state === 'loading' && (
          <p className="play-note" role="status">
            {t.playLoading}
          </p>
        )}
        {state === 'failed' && (
          <p className="play-note" role="alert">
            {t.playNo3d}
          </p>
        )}
        {ready && (
          <>
            {!moved && (
              <p className="play-hint">
                <span className="play-hint-touch">{t.playHint}</span>
                <span className="play-hint-keys">{t.playHintKeys}</span>
              </p>
            )}
            {/* Arrow keys do the same job, so the stick itself is only for fingers and mice. */}
            <div
              className="play-stick"
              aria-hidden="true"
              onPointerDown={(e) => {
                if (held.current != null) return
                held.current = e.pointerId
                e.currentTarget.setPointerCapture(e.pointerId)
                steerFrom(e)
              }}
              onPointerMove={(e) => held.current === e.pointerId && steerFrom(e)}
              onPointerUp={release}
              onPointerCancel={release}
            >
              <span ref={knob} />
            </div>
            <button type="button" className="play-jump" onPointerDown={() => scene.current?.jump()} onClick={(e) => e.detail === 0 && scene.current?.jump()}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 20V5M5.5 11.5L12 5l6.5 6.5" />
              </svg>
              {t.playJump}
            </button>
          </>
        )}
      </div>

      {ready && (
        <div className="play-dances" role="group" aria-label={t.playDances}>
          {dances.map((m) => {
            const lock = locked[`move:${m.id}`]
            return (
              <button
                key={m.id}
                type="button"
                className={`chip${lock ? ' is-locked' : ''}`}
                aria-pressed={dance === m.id}
                disabled={Boolean(lock)}
                onClick={() => scene.current?.dance(dance === m.id ? null : m.id)}
              >
                {m.label[locale]}
                {lock && <span className="chip-lock"> {lock}</span>}
              </button>
            )
          })}
        </div>
      )}
    </dialog>
  )
}
