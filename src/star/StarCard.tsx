import Link from 'next/link'
import React from 'react'

import { fill } from '@/i18n/signup'
import type { StarDictionary } from '@/i18n/star'
import type { Star } from '@/payload-types'

import { DEFAULT_CHOICES, type StarChoices } from './options'
import { KidThumb } from './KidThumb'
import { PICTURE_PX, pictureUrl } from './pictureUrl'

export const choicesOf = (s: Star) => ({ ...DEFAULT_CHOICES, ...((s.choices ?? {}) as Partial<StarChoices>) })

/**
 * A star in a grid. `locale` lets it use the star's saved picture (no 3D on the visitor's
 * phone); `canSave` (the family, organizers) saves one when the star has none yet.
 */
export function StarCard({
  star,
  t,
  href,
  locale,
  canSave = false,
}: {
  star: Star
  t: StarDictionary
  href?: string
  locale?: string
  canSave?: boolean
}) {
  const picture = locale ? pictureUrl(locale, star) : undefined
  const save = locale && canSave && !picture ? `/${locale}/star/${star.id}/picture` : undefined
  const body = (
    <>
      <KidThumb
        look={choicesOf(star)}
        className="star-card-portrait"
        // Saved pictures are made big enough for the star's own page too.
        px={save ? PICTURE_PX : 320}
        picture={picture}
        saveTo={save}
      />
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
