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

/** Whole years old on a given day. Dates of birth are stored as midnight UTC of the day. */
export const ageOn = (dateOfBirth: string, onIso: string) => {
  const dob = new Date(dateOfBirth)
  const on = new Date(new Date(onIso).toLocaleDateString('en-CA', { timeZone: TZ }))
  let age = on.getUTCFullYear() - dob.getUTCFullYear()
  const m = on.getUTCMonth() - dob.getUTCMonth()
  if (m < 0 || (m === 0 && on.getUTCDate() < dob.getUTCDate())) age--
  return age
}
