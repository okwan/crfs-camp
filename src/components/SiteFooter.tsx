import Image from 'next/image'
import React from 'react'

import type { Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'

export function SiteFooter({ locale }: { locale: Locale }) {
  const t = getDictionary(locale)
  return (
    <footer className="footer">
      <div className="wrap">
        <Image src="/brand/crfs-logo-dark-text.svg" alt="" width={160} height={42} />
        <p>{t.footer}</p>
      </div>
    </footer>
  )
}
