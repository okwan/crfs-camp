'use client'

import React, { useState, useTransition } from 'react'

import { fill } from '@/i18n/signup'
import type { StarDictionary } from '@/i18n/star'

import { toggleVote } from '../actions'

/** The vote button on a star's own page. */
export function VoteButton(props: { starId: number; name: string; voted: boolean; left: number; total: number; t: StarDictionary }) {
  const { starId, name, total, t } = props
  const [voted, setVoted] = useState(props.voted)
  const [left, setLeft] = useState(props.left)
  const [message, setMessage] = useState('')
  const [pending, startTransition] = useTransition()

  const onClick = () =>
    startTransition(async () => {
      setMessage('')
      const res = await toggleVote({ starId }).catch(() => null)
      if (!res) return setMessage(t.errGeneric)
      if (!res.ok) {
        return setMessage(
          res.error === 'limit' ? t.errVoteLimit : res.error === 'closed' ? t.errVoteClosed : res.error === 'auth' ? t.errAuth : t.errGeneric,
        )
      }
      setVoted(res.voted)
      setLeft(res.left)
    })

  return (
    <div className="vote-box">
      <button
        type="button"
        className={`vote-btn vote-btn-big${voted ? ' voted' : ''}`}
        aria-pressed={voted}
        aria-label={fill(voted ? t.unvote : t.voteFor, { name })}
        disabled={pending || (!voted && left === 0)}
        onClick={onClick}
      >
        <span aria-hidden="true">{voted ? '★ ' : '☆ '}</span>
        {voted ? t.voted : t.vote}
      </button>
      <p className="hint" aria-live="polite">
        {fill(t.votesLeft, { n: left, total })}
      </p>
      <p className="vote-message" role="status">
        {message}
      </p>
    </div>
  )
}
