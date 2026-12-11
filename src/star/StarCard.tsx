import Link from 'next/link'
import React from 'react'

import { fill } from '@/i18n/signup'
import type { StarDictionary } from '@/i18n/star'
import type { Star } from '@/payload-types'

import { DEFAULT_CHOICES, type StarChoices } from './options'
import { KidThumb } from './KidThumb'

export const choicesOf = (s: Star) => ({ ...DEFAULT_CHOICES, ...((s.choices ?? {}) as Partial<StarChoices>) })

export function StarCard({ star, t, href }: { star: Star; t: StarDictionary; href?: string }) {
  const body = (
    <>
      <KidThumb look={choicesOf(star)} className="star-card-portrait" px={320} />
      <span className="star-card-name">{star.starName}</span>
      <span className="star-card-by">{fill(t.madeBy, { name: star.creatorName })}</span>
    </>
  )
  return href ? (
    <Link href={href} className="star-card">
      {body}
    </Link>
  ) : (
    <div className="star-card">{body}</div>
  )
}
