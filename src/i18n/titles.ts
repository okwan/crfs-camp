import type { Locale } from './config'

/** Browser-tab titles for pages that have no dictionary of their own. */
const TITLES = {
  account: { en: 'My account', zh: '我的账户' },
  attendance: { en: 'Attendance', zh: '点名' },
  signIn: { en: 'Sign in', zh: '登录' },
  checkEmail: { en: 'Check your email', zh: '请查看邮箱' },
  signUp: { en: 'Camp sign-up', zh: '夏令营报名' },
  checkIn: { en: 'Check-in', zh: '签到' },
  photos: { en: 'Photo album', zh: '相册' },
  ticket: { en: 'Your ticket', zh: '您的入场券' },
  payment: { en: 'Your sign-ups and payment', zh: '您的报名和付款' },
  profile: { en: 'Star and daily report', zh: '明星和每日报告' },
} as const

export type TitleKey = keyof typeof TITLES

/** Title and robots for a page; private pages are kept out of search results. */
export function pageMeta(locale: string, key: TitleKey, opts: { private?: boolean } = {}) {
  const lang: Locale = locale === 'zh' ? 'zh' : 'en'
  return {
    title: TITLES[key][lang],
    ...(opts.private ? { robots: { index: false, follow: false } } : {}),
  }
}
