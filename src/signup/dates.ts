import type { Locale } from '../i18n/config'

export const TZ = 'America/Vancouver'

const intl = (locale: Locale) => (locale === 'zh' ? 'zh-CN' : 'en-CA')

export const formatDate = (iso: string, locale: Locale, opts: Intl.DateTimeFormatOptions = {}) =>
  new Date(iso).toLocaleDateString(intl(locale), {
    timeZone: TZ,
    month: 'long',
    day: 'numeric',
    ...opts,
  })

export const formatRange = (start: string, end: string, locale: Locale) =>
  `${formatDate(start, locale)} – ${formatDate(end, locale)}`

export const daysUntil = (iso: string) =>
  Math.ceil((new Date(iso).getTime() - Date.now()) / (24 * 60 * 60 * 1000))

/** True from the camp's first day (Vancouver time) on: families can no longer sign up for it themselves. */
export const campStarted = (startIso: string, now = Date.now()) => {
  const day = (d: string | number) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ })
  return day(startIso) <= day(now)
}

/** Whole years old on a given day. Dates of birth are stored as midnight UTC of the day. */
export const ageOn = (dateOfBirth: string, onIso: string) => {
  const dob = new Date(dateOfBirth)
  const on = new Date(new Date(onIso).toLocaleDateString('en-CA', { timeZone: TZ }))
  let age = on.getUTCFullYear() - dob.getUTCFullYear()
  const m = on.getUTCMonth() - dob.getUTCMonth()
  if (m < 0 || (m === 0 && on.getUTCDate() < dob.getUTCDate())) age--
  return age
}

/** '14:30' → '2:30 p.m.' / '14:30' (24-hour in Chinese). Schedule times are plain local clock times. */
export const formatTime = (hhmm: string, locale: Locale) => {
  const [h, m] = hhmm.split(':').map(Number)
  return new Date(Date.UTC(2000, 0, 1, h, m)).toLocaleTimeString(intl(locale), {
    timeZone: 'UTC',
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** The calendar date of camp day n (1 = the start date), as an ISO string. */
export const campDay = (startIso: string, n: number) =>
  new Date(new Date(startIso).getTime() + (n - 1) * 24 * 60 * 60 * 1000).toISOString()

/** A camp's daily hours, like '9:00 a.m. – 1:00 p.m.' (9:00–13:00 unless the CMS says otherwise). */
export const formatHours = (
  camp: { dailyStart?: string | null; dailyEnd?: string | null },
  locale: Locale,
) => `${formatTime(camp.dailyStart || '09:00', locale)} – ${formatTime(camp.dailyEnd || '13:00', locale)}`
