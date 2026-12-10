import React from 'react'

import { HAIR_COLOURS, OUTFIT_COLOURS, SKIN_TONES, type StarChoices } from './options'

type Look = Pick<StarChoices, 'performerType' | 'skin' | 'hairStyle' | 'hairColour' | 'outfit' | 'accent' | 'accessory'>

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

const BACKDROPS: Record<string, [string, string]> = {
  dancer: ['#e7b3bb', '#8f5a63'],
  singer: ['#6cc3df', '#0f3946'],
  actor: ['#ffd98f', '#d9822b'],
}

/**
 * The star's portrait, drawn from the child's picks. Pure SVG, so it renders the same
 * in the game, the gallery and the CMS, costs nothing, and can't produce anything unexpected.
 */
export function StarPortrait({ look, title, className }: { look: Look; title?: string; className?: string }) {
  const skin = SKIN_TONES[look.skin] ?? SKIN_TONES[0]
  const hair = HAIR_COLOURS[look.hairColour] ?? HAIR_COLOURS[0]
  const outfit = OUTFIT_COLOURS[look.outfit] ?? OUTFIT_COLOURS[0]
  const accent = OUTFIT_COLOURS[look.accent] ?? OUTFIT_COLOURS[4]
  const [bgTop, bgBottom] = BACKDROPS[look.performerType] ?? BACKDROPS.dancer
  const uid = `s${look.performerType}${look.skin}${look.hairStyle}${look.hairColour}${look.outfit}${look.accent}${look.accessory}`

  const frontShort = (
    <path
      d="M62 108 C58 72 82 60 100 60 C120 60 144 70 138 108 C132 90 116 82 100 83 C84 83 68 92 62 108 Z"
      fill={hair}
    />
  )

  return (
    <svg
      viewBox="0 0 200 240"
      className={className}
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
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${uid}-clip`}>
          <rect width="200" height="240" rx="22" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${uid}-clip)`}>
        <rect width="200" height="240" fill={`url(#${uid}-bg)`} />
        <polygon points={starPoints(100, 104, 112, 48)} fill="#fff" opacity="0.14" />
        <rect width="200" height="240" fill={`url(#${uid}-glow)`} />
        {/* sparkles */}
        <polygon points={starPoints(28, 34, 9, 3.5)} fill="#fff" opacity="0.8" />
        <polygon points={starPoints(172, 52, 7, 2.8)} fill="#fff" opacity="0.7" />
        <polygon points={starPoints(160, 20, 5, 2)} fill="#fff" opacity="0.6" />

        {/* what kind of performer */}
        {look.performerType === 'singer' && (
          <g fill="#fff" opacity="0.75">
            <circle cx="30" cy="150" r="6" />
            <rect x="34" y="120" width="2.5" height="30" />
            <path d="M36.5 120 q10 4 10 14 q-3 -7 -10 -8 Z" />
            <circle cx="168" cy="112" r="5" />
            <rect x="171.5" y="88" width="2.2" height="24" />
          </g>
        )}
        {look.performerType === 'dancer' && (
          <g fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.6">
            <path d="M18 160 q14 -22 30 -8" />
            <path d="M16 176 q16 -18 34 -4" />
            <path d="M182 150 q-14 -22 -30 -8" />
          </g>
        )}
        {look.performerType === 'actor' && (
          <path d="M100 0 L40 240 L160 240 Z" fill="#fff" opacity="0.12" />
        )}

        {/* hair behind the head */}
        {look.hairStyle === 'long' && (
          <path d="M58 110 C54 66 80 56 100 56 C122 56 146 66 142 110 L148 182 C128 192 72 192 52 182 Z" fill={hair} />
        )}
        {look.hairStyle === 'pigtails' && (
          <>
            <ellipse cx="54" cy="124" rx="15" ry="22" fill={hair} />
            <ellipse cx="146" cy="124" rx="15" ry="22" fill={hair} />
            <circle cx="62" cy="104" r="5" fill={accent} />
            <circle cx="138" cy="104" r="5" fill={accent} />
          </>
        )}
        {look.hairStyle === 'bun' && <circle cx="100" cy="56" r="17" fill={hair} />}

        {/* body */}
        <path d="M34 240 C36 190 66 170 100 170 C134 170 164 190 166 240 Z" fill={outfit} />
        <path d="M78 174 L100 206 L122 174 C114 171 108 170 100 170 C92 170 86 171 78 174 Z" fill={accent} />
        <polygon points={starPoints(100, 222, 11, 4.5)} fill={accent} />
        <rect x="88" y="148" width="24" height="28" rx="10" fill={skin} />

        {/* head */}
        <ellipse cx="100" cy="112" rx="38" ry="42" fill={skin} />
        <ellipse cx="62" cy="116" rx="6" ry="9" fill={skin} />
        <ellipse cx="138" cy="116" rx="6" ry="9" fill={skin} />

        {/* hair in front */}
        {(look.hairStyle === 'short' ||
          look.hairStyle === 'long' ||
          look.hairStyle === 'bun' ||
          look.hairStyle === 'pigtails') &&
          frontShort}
        {look.hairStyle === 'curly' && (
          <g fill={hair}>
            <circle cx="68" cy="96" r="14" />
            <circle cx="78" cy="78" r="16" />
            <circle cx="98" cy="70" r="17" />
            <circle cx="120" cy="76" r="16" />
            <circle cx="133" cy="94" r="14" />
            <circle cx="64" cy="112" r="9" />
            <circle cx="137" cy="112" r="9" />
          </g>
        )}
        {look.hairStyle === 'spiky' && (
          <path
            d="M62 108 L58 80 L74 88 L76 62 L90 80 L100 54 L110 80 L124 62 L126 88 L142 80 L138 108 C130 92 116 86 100 86 C84 86 70 92 62 108 Z"
            fill={hair}
          />
        )}

        {/* face */}
        <ellipse cx="85" cy="114" rx="5" ry="6" fill="#292929" />
        <ellipse cx="115" cy="114" rx="5" ry="6" fill="#292929" />
        <circle cx="87" cy="111.5" r="1.8" fill="#fff" />
        <circle cx="117" cy="111.5" r="1.8" fill="#fff" />
        <circle cx="76" cy="128" r="6" fill="#e98a96" opacity="0.45" />
        <circle cx="124" cy="128" r="6" fill="#e98a96" opacity="0.45" />
        <path d="M88 130 Q100 142 112 130" fill="none" stroke="#292929" strokeWidth="3.2" strokeLinecap="round" />

        {/* accessory */}
        {look.accessory === 'tophat' && (
          <g>
            <rect x="66" y="64" width="68" height="9" rx="4" fill="#292929" />
            <rect x="78" y="26" width="44" height="42" rx="4" fill="#292929" />
            <rect x="78" y="56" width="44" height="8" fill={accent} />
          </g>
        )}
        {look.accessory === 'crown' && (
          <polygon points="72,78 72,52 86,66 100,46 114,66 128,52 128,78" fill="#fec96b" stroke="#d9a63c" strokeWidth="2" />
        )}
        {look.accessory === 'headphones' && (
          <g>
            <path d="M58 112 C56 60 144 60 142 112" fill="none" stroke="#292929" strokeWidth="7" strokeLinecap="round" />
            <rect x="48" y="104" width="16" height="28" rx="7" fill={accent} />
            <rect x="136" y="104" width="16" height="28" rx="7" fill={accent} />
          </g>
        )}
        {look.accessory === 'bow' && (
          <g fill={accent}>
            <path d="M118 66 L100 56 L100 78 Z" />
            <path d="M118 66 L136 56 L136 78 Z" />
            <circle cx="118" cy="67" r="5" />
          </g>
        )}
        {look.accessory === 'glasses' && (
          <g fill={accent} stroke="#292929" strokeWidth="1.5" opacity="0.95">
            <polygon points={starPoints(85, 114, 13, 6)} />
            <polygon points={starPoints(115, 114, 13, 6)} />
            <path d="M95 112 L105 112" stroke="#292929" strokeWidth="2.5" fill="none" />
          </g>
        )}
        {look.accessory === 'mic' && (
          <g>
            <rect x="146" y="172" width="8" height="46" rx="4" fill="#292929" transform="rotate(-18 150 195)" />
            <circle cx="156" cy="168" r="11" fill="#9aa5ab" />
            <circle cx="156" cy="168" r="11" fill="none" stroke="#292929" strokeWidth="2" />
          </g>
        )}
      </g>
    </svg>
  )
}
