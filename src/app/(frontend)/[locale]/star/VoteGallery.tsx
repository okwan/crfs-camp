'use client'

import Link from 'next/link'
import React, { useState, useTransition } from 'react'

import { fill } from '@/i18n/signup'
import type { StarDictionary } from '@/i18n/star'
import type { Star } from '@/payload-types'
import { StarCard } from '@/star/StarCard'

import { toggleVote } from './actions'

type Props = {
  stars: Star[]
  t: StarDictionary
  locale: string
  /** Stars this account has voted for. */
  initialVoted: number[]
  /** This family's own stars: no voting for yourself. */
  ownIds: number[]
  total: number
  signedIn: boolean
  /** Organizers save pictures for stars that have none. */
  canSaveAll?: boolean
}

/** The gallery while voting is open: each card gets a vote button, and the count of votes left stays in step. */
export function VoteGallery({ stars, t, locale, initialVoted, ownIds, total, signedIn, canSaveAll = false }: Props) {
  const [voted, setVoted] = useState<number[]>(initialVoted)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState<number | null>(null)
  const [, startTransition] = useTransition()
  const left = Math.max(0, total - voted.length)

  const onVote = (star: Star) => {
    setBusy(star.id)
    setMessage('')
    startTransition(async () => {
      const res = await toggleVote({ starId: star.id }).catch(() => null)
      setBusy(null)
      if (!res) return setMessage(t.errGeneric)
      if (!res.ok) {
        const errors: Record<string, string> = {
          limit: t.errVoteLimit,
          closed: t.errVoteClosed,
          auth: t.errAuth,
          own: t.ownStar,
          invalid: t.errGeneric,
        }
        return setMessage(errors[res.error] ?? t.errGeneric)
      }
      setVoted((v) => (res.voted ? [...v.filter((id) => id !== star.id), star.id] : v.filter((id) => id !== star.id)))
    })
  }

  return (
    <>
      {signedIn ? (
        <p className="vote-left" aria-live="polite">
          <strong>{fill(t.votesLeft, { n: left, total })}</strong>
          <span className="vote-stars" aria-hidden="true">
            {Array.from({ length: total }, (_, i) => (i < left ? '★' : '☆')).join(' ')}
          </span>
        </p>
      ) : (
        <p className="vote-left">
          <Link className="btn" href={`/${locale}/sign-in`}>
            {t.signInToVote}
          </Link>
        </p>
      )}
      <p className="vote-message" role="status">
        {message}
      </p>
      <ul className="star-grid">
        {stars.map((s) => {
          const isVoted = voted.includes(s.id)
          const own = ownIds.includes(s.id)
          return (
            <li key={s.id} className={isVoted ? 'is-voted' : undefined}>
              <StarCard star={s} t={t} href={`/${locale}/star/${s.id}`} locale={locale} canSave={canSaveAll || own} />
              {signedIn &&
                (own ? (
                  <p className="star-status">{t.ownStar}</p>
                ) : (
                  <button
                    type="button"
                    className={`vote-btn${isVoted ? ' voted' : ''}`}
                    aria-pressed={isVoted}
                    aria-label={fill(isVoted ? t.unvote : t.voteFor, { name: s.starName })}
                    disabled={busy === s.id || (!isVoted && left === 0)}
                    onClick={() => onVote(s)}
                  >
                    <span aria-hidden="true">{isVoted ? '★ ' : '☆ '}</span>
                    {isVoted ? t.voted : t.vote}
                  </button>
                ))}
            </li>
          )
        })}
      </ul>
    </>
  )
}
