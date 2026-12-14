'use client'

import { useTranslation } from '@payloadcms/ui'
import type { DefaultCellComponentProps } from 'payload'
import React from 'react'

import { starText } from '@/admin/text'

/** A star's status in the list, as a coloured pill. */
export default function StarStatusCell({ cellData }: DefaultCellComponentProps) {
  const { i18n } = useTranslation()
  const s = String(cellData ?? '')
  return <span className={`crfs-pill crfs-pill--${s}`}>{starText(i18n.language).status[s] ?? s}</span>
}
