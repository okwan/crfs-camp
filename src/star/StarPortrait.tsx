import React from 'react'

import { DEFAULT_CHOICES, HAIR_COLOURS, OUTFIT_COLOURS, SKIN_TONES, SLIDER_MAX, type StarChoices } from './options'

type LookKeys =
  | 'performerType'
  | 'skin'
  | 'hairStyle'
  | 'hairColour'
  | 'outfit'
  | 'accent'
  | 'accessory'
  | 'eyes'
  | 'mouth'
  | 'outfitStyle'
  | 'pattern'
  | 'stage'
  | 'effect'
  | 'eyeSize'
  | 'blush'
  | 'glow'
/** Older stars were saved before some picks existed, so those are optional. */
export type Look = Pick<StarChoices, 'performerType' | 'skin' | 'hairStyle' | 'hairColour' | 'outfit' | 'accent' | 'accessory'> &
  Partial<Pick<StarChoices, LookKeys>>

/** Parts of the picture to zoom into, for the option tiles in the game. */
const CROPS = {
  full: '0 0 200 240',
  head: '38 28 124 124',
  face: '56 80 88 72',
  body: '20 140 160 100',
  extra: '26 14 148 148',
} as const
export type Crop = keyof typeof CROPS

/** Points of a five-pointed star, for SVG polygons. */
function starPoints(cx: number, cy: number, outer: number, inner: number) {
  const pts: string[] = []
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = (Math.PI / 5) * i - Math.PI / 2
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`)
  }
  return pts.join(' ')
}

export const BACKDROPS: Record<string, [string, string]> = {
  dancer: ['#e7b3bb', '#8f5a63'],
  singer: ['#6cc3df', '#0f3946'],
  actor: ['#ffd98f', '#d9822b'],
  sunset: ['#ffb36b', '#b8446b'],
  ocean: ['#7fe0e0', '#155a8a'],
  candy: ['#ffd1ec', '#b06ad9'],
  galaxy: ['#5a3fa0', '#0b0f2e'],
  forest: ['#bfe7a6', '#2f6e4a'],
  gold: ['#fff0b8', '#c98a12'],
}

/** A short, stable id for the look, so each picture's gradients don't clash. */
function hashOf(s: string) {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0
  return h.toString(36)
}

const INK = '#292929'

/**
 * The star's portrait, drawn from the child's picks. Pure SVG, so it renders the same
 * in the game, the gallery and the CMS, costs nothing, and can't produce anything unexpected.
 * `animated` adds the idle bounce, blinking and twinkling used on the game's stage.
 */
export function StarPortrait({
  look: given,
  title,
  className,
  animated = false,
  crop = 'full',
}: {
  look: Look
  title?: string
  className?: string
  animated?: boolean
  crop?: Crop
}) {
  const look = { ...DEFAULT_CHOICES, ...given }
  const skin = SKIN_TONES[look.skin] ?? SKIN_TONES[0]
  const hair = HAIR_COLOURS[look.hairColour] ?? HAIR_COLOURS[0]
  const outfit = OUTFIT_COLOURS[look.outfit] ?? OUTFIT_COLOURS[0]
  const accent = OUTFIT_COLOURS[look.accent] ?? OUTFIT_COLOURS[4]
  const stageKey = look.stage === 'auto' ? look.performerType : look.stage
  const [bgTop, bgBottom] = BACKDROPS[stageKey] ?? BACKDROPS.dancer
  const glow = Math.min(SLIDER_MAX, Math.max(0, look.glow)) / SLIDER_MAX
  const eyeScale = 0.8 + (Math.min(SLIDER_MAX, Math.max(0, look.eyeSize)) / SLIDER_MAX) * 0.5
  const blush = (Math.min(SLIDER_MAX, Math.max(0, look.blush)) / SLIDER_MAX) * 0.75
  const uid = `s${hashOf(JSON.stringify(look) + crop)}`
  const effect = look.effect === 'auto' ? { dancer: 'swish', singer: 'notes', actor: 'confetti' }[look.performerType] ?? 'swish' : look.effect
  const dark = stageKey === 'galaxy'

  // ---------- body ----------
  const bodyPath = 'M34 240 C36 190 66 170 100 170 C134 170 164 190 166 240 Z'
  const pattern = look.pattern !== 'plain' && look.outfitStyle !== 'sequin' && (
    <g clipPath={`url(#${uid}-body)`} opacity="0.55">
      {look.pattern === 'stripes' &&
        Array.from({ length: 8 }, (_, i) => <rect key={i} x="20" y={176 + i * 9} width="160" height="4" fill={accent} />)}
      {look.pattern === 'dots' &&
        Array.from({ length: 24 }, (_, i) => (
          <circle key={i} cx={40 + (i % 8) * 18 + (Math.floor(i / 8) % 2) * 9} cy={186 + Math.floor(i / 8) * 18} r="3.6" fill={accent} />
        ))}
      {look.pattern === 'stars' &&
        Array.from({ length: 12 }, (_, i) => (
          <polygon
            key={i}
            points={starPoints(44 + (i % 6) * 22 + (Math.floor(i / 6) % 2) * 11, 192 + Math.floor(i / 6) * 22, 6, 2.6)}
            fill={accent}
          />
        ))}
    </g>
  )

  const top = (() => {
    switch (look.outfitStyle) {
      case 'jacket':
        return (
          <>
            <path d={bodyPath} fill={outfit} />
            {pattern}
            <path d="M84 172 L100 240 L116 172 C110 170 106 170 100 170 C94 170 90 170 84 172 Z" fill="#fff" />
            <path d="M84 172 L72 214 L92 204 L100 240 Z" fill={accent} />
            <path d="M116 172 L128 214 L108 204 L100 240 Z" fill={accent} />
            <circle cx="100" cy="214" r="2.6" fill={INK} />
            <circle cx="100" cy="228" r="2.6" fill={INK} />
          </>
        )
      case 'hoodie':
        return (
          <>
            <path d={bodyPath} fill={outfit} />
            {pattern}
            <path d="M66 182 C66 160 134 160 134 182 C124 176 112 174 100 174 C88 174 76 176 66 182 Z" fill={accent} />
            <path d="M92 182 L90 206 M108 182 L110 206" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
            <rect x="74" y="216" width="52" height="24" rx="8" fill={accent} opacity="0.7" />
          </>
        )
      case 'dress':
        return (
          <>
            <path d={bodyPath} fill={outfit} />
            {pattern}
            <path d="M80 174 C86 190 114 190 120 174 C114 171 108 170 100 170 C92 170 86 171 80 174 Z" fill={skin} />
            <path
              d="M64 180 q6 8 12 0 q6 8 12 0 q6 8 12 0 q6 8 12 0 q6 8 12 0 q6 8 12 0"
              fill="none"
              stroke={accent}
              strokeWidth="4"
              strokeLinecap="round"
            />
            <polygon points={starPoints(100, 216, 10, 4.2)} fill={accent} />
          </>
        )
      case 'tux':
        return (
          <>
            <path d={bodyPath} fill={outfit} />
            <path d="M84 172 L100 240 L116 172 C110 170 106 170 100 170 C94 170 90 170 84 172 Z" fill="#fff" />
            <path d="M84 172 L76 220 L100 240 Z" fill={INK} opacity="0.85" />
            <path d="M116 172 L124 220 L100 240 Z" fill={INK} opacity="0.85" />
            <path d="M100 182 L88 175 L88 189 Z M100 182 L112 175 L112 189 Z" fill={accent} />
            <circle cx="100" cy="182" r="3" fill={accent} />
          </>
        )
      case 'sequin':
        return (
          <>
            <path d={bodyPath} fill={outfit} />
            <g clipPath={`url(#${uid}-body)`}>
              {Array.from({ length: 60 }, (_, i) => (
                <circle
                  key={i}
                  cx={30 + (i % 12) * 13 + (Math.floor(i / 12) % 2) * 6}
                  cy={178 + Math.floor(i / 12) * 13}
                  r="3.4"
                  fill={i % 3 === 0 ? '#fff' : accent}
                  opacity={i % 3 === 0 ? 0.7 : 0.9}
                  className={animated && i % 7 === 0 ? 'sp-twinkle' : undefined}
                />
              ))}
            </g>
            <path d="M80 174 C86 188 114 188 120 174 C114 171 108 170 100 170 C92 170 86 171 80 174 Z" fill={skin} />
          </>
        )
      default:
        return (
          <>
            <path d={bodyPath} fill={outfit} />
            {pattern}
            <path d="M78 174 L100 206 L122 174 C114 171 108 170 100 170 C92 170 86 171 78 174 Z" fill={accent} />
            <polygon points={starPoints(100, 222, 11, 4.5)} fill={accent} />
          </>
        )
    }
  })()

  // ---------- hair ----------
  const fringe = (
    <path d="M62 108 C58 72 82 60 100 60 C120 60 144 70 138 108 C132 90 116 82 100 83 C84 83 68 92 62 108 Z" fill={hair} />
  )
  const hairBack = (() => {
    switch (look.hairStyle) {
      case 'long':
        return <path d="M58 110 C54 66 80 56 100 56 C122 56 146 66 142 110 L148 182 C128 192 72 192 52 182 Z" fill={hair} />
      case 'pigtails':
        return (
          <>
            <ellipse cx="54" cy="124" rx="15" ry="22" fill={hair} />
            <ellipse cx="146" cy="124" rx="15" ry="22" fill={hair} />
            <circle cx="62" cy="104" r="5" fill={accent} />
            <circle cx="138" cy="104" r="5" fill={accent} />
          </>
        )
      case 'bun':
        return <circle cx="100" cy="56" r="17" fill={hair} />
      case 'afro':
        return (
          <g fill={hair}>
            <circle cx="100" cy="92" r="56" />
            <circle cx="56" cy="118" r="20" />
            <circle cx="144" cy="118" r="20" />
          </g>
        )
      case 'ponytail':
        return <path d="M128 78 C160 74 168 120 150 158 C146 128 140 108 124 96 Z" fill={hair} />
      case 'bob':
        return <path d="M56 112 C52 64 80 54 100 54 C120 54 148 64 144 112 L146 150 C134 156 122 150 118 144 L82 144 C78 150 66 156 54 150 Z" fill={hair} />
      default:
        return null
    }
  })()
  const hairFront = (() => {
    switch (look.hairStyle) {
      case 'curly':
        return (
          <g fill={hair}>
            <circle cx="68" cy="96" r="14" />
            <circle cx="78" cy="78" r="16" />
            <circle cx="98" cy="70" r="17" />
            <circle cx="120" cy="76" r="16" />
            <circle cx="133" cy="94" r="14" />
            <circle cx="64" cy="112" r="9" />
            <circle cx="137" cy="112" r="9" />
          </g>
        )
      case 'spiky':
        return (
          <path
            d="M62 108 L58 80 L74 88 L76 62 L90 80 L100 54 L110 80 L124 62 L126 88 L142 80 L138 108 C130 92 116 86 100 86 C84 86 70 92 62 108 Z"
            fill={hair}
          />
        )
      case 'afro':
        return <path d="M62 106 C60 80 80 70 100 70 C120 70 140 80 138 106 C128 92 116 88 100 88 C84 88 72 92 62 106 Z" fill={hair} />
      case 'bob':
        return <path d="M60 112 C56 70 80 60 100 60 C120 60 144 70 140 112 C134 96 120 86 104 88 L96 98 L90 88 C78 90 66 98 60 112 Z" fill={hair} />
      case 'ponytail':
        return (
          <>
            {fringe}
            <circle cx="128" cy="80" r="6" fill={accent} />
          </>
        )
      default:
        return fringe
    }
  })()

  // ---------- face ----------
  const eye = (cx: number, side: 'l' | 'r') => {
    const kind = look.eyes === 'wink' && side === 'r' ? 'happy' : look.eyes
    switch (kind) {
      case 'happy':
        return <path d={`M${cx - 6} 116 Q${cx} 106 ${cx + 6} 116`} fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
      case 'starry':
        return <polygon points={starPoints(cx, 114, 8, 3.4)} fill={accent === '#ffffff' ? '#fec96b' : accent} stroke={INK} strokeWidth="1.4" />
      case 'sleepy':
        return (
          <>
            <ellipse cx={cx} cy="116" rx="5.5" ry="4" fill={INK} />
            <path d={`M${cx - 7} 113 L${cx + 7} 113`} stroke={skin} strokeWidth="4" />
            <path d={`M${cx - 7} 114 L${cx + 7} 114`} stroke={INK} strokeWidth="2" strokeLinecap="round" />
          </>
        )
      case 'sparkle':
        return (
          <>
            <ellipse cx={cx} cy="114" rx="7" ry="8.5" fill={INK} />
            <circle cx={cx + 2.5} cy="110.5" r="2.6" fill="#fff" />
            <circle cx={cx - 2.5} cy="118" r="1.4" fill="#fff" />
          </>
        )
      default:
        return (
          <>
            <ellipse cx={cx} cy="114" rx="5" ry="6" fill={INK} />
            <circle cx={cx + 2} cy="111.5" r="1.8" fill="#fff" />
          </>
        )
    }
  }
  const mouth = (() => {
    switch (look.mouth) {
      case 'grin':
        return (
          <>
            <path d="M86 128 Q100 146 114 128 Z" fill="#7a2e3a" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
            <path d="M88 129 L112 129 L110 132 L90 132 Z" fill="#fff" />
          </>
        )
      case 'sing':
        return <ellipse cx="100" cy="133" rx="7" ry="8.5" fill="#7a2e3a" stroke={INK} strokeWidth="2.6" />
      case 'tongue':
        return (
          <>
            <path d="M88 130 Q100 142 112 130" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
            <path d="M101 136 q6 0 6 6 q0 5 -5 5 q-5 0 -5 -5 Z" fill="#e8798a" stroke={INK} strokeWidth="1.8" />
          </>
        )
      case 'smirk':
        return <path d="M90 133 Q104 138 113 127" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
      default:
        return <path d="M88 130 Q100 142 112 130" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
    }
  })()

  // ---------- floating effects ----------
  const effects = (() => {
    const c = dark ? '#fff7d6' : '#fff'
    switch (effect) {
      case 'notes':
        return (
          <g fill={c} opacity="0.8">
            <g className={animated ? 'sp-float' : undefined}>
              <circle cx="30" cy="150" r="6" />
              <rect x="34" y="120" width="2.5" height="30" />
              <path d="M36.5 120 q10 4 10 14 q-3 -7 -10 -8 Z" />
            </g>
            <g className={animated ? 'sp-float sp-delay' : undefined}>
              <circle cx="168" cy="112" r="5" />
              <rect x="171.5" y="88" width="2.2" height="24" />
            </g>
          </g>
        )
      case 'hearts':
        return (
          <g fill="#ff8fab" opacity="0.85">
            {[
              [28, 150, 1],
              [172, 116, 0.8],
              [160, 170, 0.6],
            ].map(([x, y, k], i) => (
              <path
                key={i}
                className={animated ? `sp-float${i % 2 ? ' sp-delay' : ''}` : undefined}
                transform={`translate(${x} ${y}) scale(${k})`}
                d="M0 6 C-10 -2 -6 -12 0 -6 C6 -12 10 -2 0 6 Z"
              />
            ))}
          </g>
        )
      case 'confetti':
        return (
          <g>
            {Array.from({ length: 18 }, (_, i) => (
              <rect
                key={i}
                className={animated && i % 3 === 0 ? 'sp-twinkle' : undefined}
                x={(i * 47) % 190}
                y={(i * 29) % 120 + 8}
                width="6"
                height="3"
                rx="1"
                fill={['#fec96b', '#65bc7b', '#3fa9cc', '#ef7fb0', '#fff'][i % 5]}
                transform={`rotate(${(i * 37) % 180} ${(i * 47) % 190 + 3} ${(i * 29) % 120 + 9})`}
              />
            ))}
          </g>
        )
      case 'bubbles':
        return (
          <g fill="none" stroke={c} strokeWidth="2" opacity="0.7">
            {[
              [26, 160, 9],
              [40, 128, 5],
              [172, 140, 8],
              [160, 106, 4],
            ].map(([x, y, r], i) => (
              <circle key={i} cx={x} cy={y} r={r} className={animated ? `sp-float${i % 2 ? ' sp-delay' : ''}` : undefined} />
            ))}
          </g>
        )
      case 'lights':
        return (
          <g fill="#fff" opacity={0.08 + glow * 0.1}>
            <path d="M20 0 L0 0 L70 240 L110 240 Z" />
            <path d="M180 0 L200 0 L130 240 L90 240 Z" />
          </g>
        )
      case 'swish':
        return (
          <g fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" opacity="0.6">
            <path d="M18 160 q14 -22 30 -8" />
            <path d="M16 176 q16 -18 34 -4" />
            <path d="M182 150 q-14 -22 -30 -8" />
          </g>
        )
      default:
        return null
    }
  })()

  // ---------- accessories ----------
  const accessory = (() => {
    switch (look.accessory) {
      case 'tophat':
        return (
          <g>
            <rect x="66" y="64" width="68" height="9" rx="4" fill={INK} />
            <rect x="78" y="26" width="44" height="42" rx="4" fill={INK} />
            <rect x="78" y="56" width="44" height="8" fill={accent} />
          </g>
        )
      case 'crown':
        return <polygon points="72,78 72,52 86,66 100,46 114,66 128,52 128,78" fill="#fec96b" stroke="#d9a63c" strokeWidth="2" />
      case 'headphones':
        return (
          <g>
            <path d="M58 112 C56 60 144 60 142 112" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" />
            <rect x="48" y="104" width="16" height="28" rx="7" fill={accent} />
            <rect x="136" y="104" width="16" height="28" rx="7" fill={accent} />
          </g>
        )
      case 'bow':
        return (
          <g fill={accent}>
            <path d="M118 66 L100 56 L100 78 Z" />
            <path d="M118 66 L136 56 L136 78 Z" />
            <circle cx="118" cy="67" r="5" />
          </g>
        )
      case 'glasses':
        return (
          <g fill={accent} stroke={INK} strokeWidth="1.5" opacity="0.95">
            <polygon points={starPoints(85, 114, 13, 6)} />
            <polygon points={starPoints(115, 114, 13, 6)} />
            <path d="M95 112 L105 112" stroke={INK} strokeWidth="2.5" fill="none" />
          </g>
        )
      case 'mic':
        return (
          <g>
            <rect x="146" y="172" width="8" height="46" rx="4" fill={INK} transform="rotate(-18 150 195)" />
            <circle cx="156" cy="168" r="11" fill="#9aa5ab" />
            <circle cx="156" cy="168" r="11" fill="none" stroke={INK} strokeWidth="2" />
          </g>
        )
      case 'cap':
        return (
          <g>
            <path d="M62 90 C62 56 138 56 138 90 Z" fill={accent} />
            <path d="M60 90 L150 90 C150 98 120 98 108 94 L60 94 Z" fill={outfit === accent ? INK : outfit} />
            <circle cx="100" cy="62" r="4" fill={outfit === accent ? INK : outfit} />
          </g>
        )
      case 'flower':
        return (
          <g transform="translate(130 74)">
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} cx="0" cy="-8" rx="5" ry="8" fill={accent === '#ffffff' ? '#ef7fb0' : accent} transform={`rotate(${a})`} />
            ))}
            <circle r="4.5" fill="#fec96b" />
          </g>
        )
      case 'mask':
        return (
          <g>
            <path
              d="M70 106 C78 98 92 100 98 108 L102 108 C108 100 122 98 130 106 C132 118 122 124 112 120 L100 114 L88 120 C78 124 68 118 70 106 Z"
              fill={accent === '#ffffff' ? '#7b5bd6' : accent}
              stroke={INK}
              strokeWidth="1.6"
            />
            <path d="M130 106 L142 96" stroke="#fec96b" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        )
      default:
        return null
    }
  })()
  // The mask sits under the eyes (they peek through); everything else goes on top.
  const maskFirst = look.accessory === 'mask'

  return (
    <svg
      viewBox={CROPS[crop]}
      className={[className, animated ? 'sp-animated' : ''].filter(Boolean).join(' ') || undefined}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={bgTop} />
          <stop offset="1" stopColor={bgBottom} />
        </linearGradient>
        <radialGradient id={`${uid}-glow`} cx="0.5" cy="0.38" r="0.5">
          <stop offset="0" stopColor="#fff" stopOpacity={0.2 + glow * 0.55} />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${uid}-clip`}>
          <rect width="200" height="240" rx={crop === 'full' ? 22 : 0} />
        </clipPath>
        <clipPath id={`${uid}-body`}>
          <path d={bodyPath} />
        </clipPath>
      </defs>

      <g clipPath={`url(#${uid}-clip)`}>
        <rect width="200" height="240" fill={`url(#${uid}-bg)`} />
        {dark &&
          Array.from({ length: 22 }, (_, i) => (
            <circle key={i} cx={(i * 53) % 200} cy={(i * 31) % 160} r={i % 4 === 0 ? 1.4 : 0.8} fill="#fff" opacity="0.8" />
          ))}
        <polygon points={starPoints(100, 104, 112, 48)} fill="#fff" opacity={0.06 + glow * 0.14} />
        <rect width="200" height="240" fill={`url(#${uid}-glow)`} />
        <g className={animated ? 'sp-twinkle' : undefined}>
          <polygon points={starPoints(28, 34, 9, 3.5)} fill="#fff" opacity="0.8" />
          <polygon points={starPoints(160, 20, 5, 2)} fill="#fff" opacity="0.6" />
        </g>
        <polygon className={animated ? 'sp-twinkle sp-delay' : undefined} points={starPoints(172, 52, 7, 2.8)} fill="#fff" opacity="0.7" />
        {effects}

        <g className={animated ? 'sp-char' : undefined}>
          {hairBack}
          {top}
          <rect x="88" y="148" width="24" height="28" rx="10" fill={skin} />
          <ellipse cx="100" cy="112" rx="38" ry="42" fill={skin} />
          <ellipse cx="62" cy="116" rx="6" ry="9" fill={skin} />
          <ellipse cx="138" cy="116" rx="6" ry="9" fill={skin} />
          {hairFront}

          {maskFirst && accessory}
          {(
            <g className={animated ? 'sp-blink' : undefined} transform={`translate(100 114) scale(${eyeScale}) translate(-100 -114)`}>
              {eye(85, 'l')}
              {eye(115, 'r')}
            </g>
          )}
          <circle cx="76" cy="128" r="6.5" fill="#e98a96" opacity={blush} />
          <circle cx="124" cy="128" r="6.5" fill="#e98a96" opacity={blush} />
          {mouth}
          {!maskFirst && accessory}
        </g>
      </g>
    </svg>
  )
}
