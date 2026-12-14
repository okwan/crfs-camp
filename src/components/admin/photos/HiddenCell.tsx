'use client'

import { useTranslation } from '@payloadcms/ui'
import type { DefaultCellComponentProps } from 'payload'
import React from 'react'

import { photoText } from '@/admin/text'

/** "Hide from families" in the Photos list, in words (the default shows a blank as "general:null"). */
export default function HiddenCell({ cellData }: DefaultCellComponentProps) {
  const { i18n } = useTranslation()
  const t = photoText(i18n.language)
  return cellData ? <span className="crfs-pill crfs-pill--cancelled">{t.hidden}</span> : <span className="crfs-pill">{t.shown}</span>
}
