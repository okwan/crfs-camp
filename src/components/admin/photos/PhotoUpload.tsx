import type { Payload } from 'payload'
import React from 'react'

import { uploadCamps } from '@/admin/photoUpload'
import type { User } from '@/payload-types'

import { PhotoDrop } from './PhotoDrop'

type Props = {
  payload: Payload
  user?: unknown
  i18n: { language: string }
  searchParams?: Record<string, unknown>
}

/** Above the Photos list: pick a camp and drop in many photos at once, without leaving the CMS. */
export default async function PhotoUpload({ payload, user, i18n, searchParams }: Props) {
  if (!user) return null
  const lang = i18n.language === 'zh' ? 'zh' : 'en'
  const camps = await uploadCamps(payload, user as User, lang)
  const where = (searchParams?.where ?? {}) as Record<string, { equals?: string } | undefined>
  const picked = Number(where.camp?.equals)
  const initial = camps.find((c) => c.id === picked)?.id ?? (camps.length === 1 ? camps[0].id : null)
  return <PhotoDrop camps={camps} initialCamp={initial} lang={lang} />
}
