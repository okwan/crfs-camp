'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React from 'react'

/** A page that doesn't exist (or was taken down). */
export default function NotFound() {
  const zh = usePathname()?.startsWith('/zh')
  return (
    <main id="main" tabIndex={-1} className="oops" lang={zh ? 'zh-Hans' : 'en'}>
      <div className="oops-card">
        <Image className="oops-logo" src="/brand/crfs-logo-white-text.svg" alt="Christian Respite Family Service" width={200} height={52} />
        <p className="oops-kicker">404</p>
        <h1>{zh ? '找不到这一页' : "We can't find that page"}</h1>
        <p>{zh ? '链接可能写错了，或者这一页已经移走了。' : 'The link may be mistyped, or the page has moved.'}</p>
        <div className="oops-actions">
          <Link className="cta" href={zh ? '/zh' : '/en'}>
            {zh ? '回到首页' : 'Go to the home page'}
          </Link>
          <Link className="oops-home" href={zh ? '/zh/schedule' : '/en/schedule'}>
            {zh ? '查看营地日程' : 'See the camp schedule'}
          </Link>
        </div>
      </div>
    </main>
  )
}
