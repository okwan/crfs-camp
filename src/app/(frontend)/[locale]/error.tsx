'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useEffect } from 'react'

/** Something broke while showing a page: say so kindly and offer a way back. */
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  const zh = usePathname()?.startsWith('/zh')
  useEffect(() => {
    console.error(error)
  }, [error])
  return (
    <main id="main" tabIndex={-1} className="oops" lang={zh ? 'zh-Hans' : 'en'}>
      <div className="oops-card">
        <Image className="oops-logo" src="/brand/crfs-logo-white-text.svg" alt="Christian Respite Family Service" width={200} height={52} />
        <p className="oops-kicker">{zh ? '哎呀' : 'Oops'}</p>
        <h1>{zh ? '这一页出了点问题' : 'Something went wrong on this page'}</h1>
        <p>{zh ? '请再试一次。如果还是不行，请稍后再来。' : 'Please try again. If it keeps happening, come back a little later.'}</p>
        <div className="oops-actions">
          <button type="button" className="cta" onClick={() => retry()}>
            {zh ? '再试一次' : 'Try again'}
          </button>
          <Link className="oops-home" href={zh ? '/zh' : '/en'}>
            {zh ? '回到首页' : 'Go to the home page'}
          </Link>
        </div>
      </div>
    </main>
  )
}
