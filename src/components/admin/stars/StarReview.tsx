import type { Payload } from 'payload'
import React from 'react'

import type { Star } from '@/payload-types'
import { choicesOf } from '@/star/StarCard'
import { pictureUrl } from '@/star/pictureUrl'

import { StarReviewCard } from './StarReviewCard'

type Props = { data?: Partial<Star>; payload: Payload; i18n: { language: string } }

/** At the top of a star in the CMS: its picture and story, with Approve / Not approved and the next one waiting. */
export default async function StarReview({ data, payload, i18n }: Props) {
  if (!data?.id) return null
  const lang = i18n.language === 'zh' ? 'zh' : 'en'
  const waiting = await payload.find({
    collection: 'stars',
    where: { and: [{ status: { equals: 'submitted' } }, { id: { not_equals: data.id } }] },
    sort: 'updatedAt',
    limit: 1,
    depth: 0,
    overrideAccess: true,
    select: { status: true },
  })
  return (
    <StarReviewCard
      lang={lang}
      id={data.id}
      look={choicesOf(data as Star)}
      picture={pictureUrl('en', data as Star)}
      starName={data.starName ?? ''}
      creatorName={data.creatorName ?? ''}
      bioEn={data.bioEn ?? ''}
      bioZh={data.bioZh ?? ''}
      catchphrase={data.catchphrase ?? ''}
      nextId={waiting.docs[0]?.id ?? null}
      waitingCount={waiting.totalDocs}
    />
  )
}
