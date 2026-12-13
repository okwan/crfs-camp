import { NextResponse, type NextRequest } from 'next/server'

import { siteUrl } from './auth/siteUrl'
import { defaultLocale, isLocale } from './i18n/config'

// Sends visitors from "/" (and any path without a language) to /en/... or /zh/...,
// based on their browser's language.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const first = pathname.split('/')[1] ?? ''
  if (isLocale(first)) return NextResponse.next()

  const accept = request.headers.get('accept-language')?.toLowerCase() ?? ''
  const locale = accept.startsWith('zh') ? 'zh' : defaultLocale

  const url = siteUrl(`/${locale}${pathname === '/' ? '' : pathname}`, request)
  url.search = request.nextUrl.search
  return NextResponse.redirect(url)
}

export const config = {
  // Skip the CMS, the API, sign-in callbacks, Next.js internals and static files.
  matcher: ['/((?!admin|api|auth|jobs|_next|brand|favicon.ico|.*\\..*).*)'],
}
