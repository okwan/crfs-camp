import 'server-only'

import QRCode from 'qrcode'

import { siteOrigin } from '@/auth/google'

/** The link a leader's phone camera opens when it scans a camper's ticket. */
export const checkInUrl = (locale: string, code: string) =>
  `${siteOrigin()}/${locale}/check-in/${encodeURIComponent(code)}`

/** The ticket's QR code as inline SVG. */
export const checkInQr = (locale: string, code: string) =>
  QRCode.toString(checkInUrl(locale, code), { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0a2a34', light: '#ffffff' } })
