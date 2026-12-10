export const locales = ['en', 'zh'] as const
export type Locale = (typeof locales)[number]
export const defaultLocale: Locale = 'en'

export const isLocale = (value: string): value is Locale =>
  (locales as readonly string[]).includes(value)

export const localeLabels: Record<Locale, string> = {
  en: 'English',
  zh: '简体中文',
}

export const htmlLang: Record<Locale, string> = {
  en: 'en',
  zh: 'zh-Hans',
}
