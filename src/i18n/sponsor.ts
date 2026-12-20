import type { Locale } from './config'

const en = {
  nav: 'Sponsor',
  title: 'Sponsor camp',
  intro: 'Businesses, churches and families make camp possible. Pick something to sponsor and we’ll thank you here.',
  waysHeading: 'What you can sponsor',
  sponsorThis: 'Sponsor this',
  sponsorThisLabel: 'Sponsor {title}',
  mailSubject: 'Sponsoring CRFS Summer Camp: {title}',
  photoOf: 'Photo {n} of {total}',
  sponsorsHeading: 'Our camp sponsors',
  sponsorsIntro: 'Thank you to everyone who helps kids take the stage.',
  noSponsors: 'Be our first sponsor this year.',
  visitSite: '{name} (opens their website)',
  askHeading: 'Become a sponsor',
  askBody: 'Email us and we’ll talk about what fits. Sponsors are thanked on this page and at the final show.',
  askButton: 'Email us about sponsoring',
  orDonate: 'Or make a donation',
  noWays: 'Sponsorship details are on their way. Email us in the meantime.',
}

const zh: typeof en = {
  nav: '赞助',
  title: '赞助营会',
  intro: '企业、教会和家庭的支持让营会得以举办。选择一个赞助项目，我们会在这里向您致谢。',
  waysHeading: '可赞助的项目',
  sponsorThis: '赞助这一项',
  sponsorThisLabel: '赞助“{title}”',
  mailSubject: '赞助 CRFS 夏令营：{title}',
  photoOf: '第 {n} 张，共 {total} 张',
  sponsorsHeading: '我们的营会赞助商',
  sponsorsIntro: '感谢每一位帮助孩子们登上舞台的朋友。',
  noSponsors: '欢迎成为今年第一位赞助商。',
  visitSite: '{name}（打开对方网站）',
  askHeading: '成为赞助商',
  askBody: '给我们发电子邮件，我们一起商量合适的方式。赞助商会在这个页面和结业演出上获得致谢。',
  askButton: '发邮件咨询赞助',
  orDonate: '或者直接捐款',
  noWays: '赞助详情即将公布。在此期间请给我们发电子邮件。',
}

export type SponsorDictionary = typeof en

const dictionaries: Record<Locale, SponsorDictionary> = { en, zh }

export const getSponsorDictionary = (locale: Locale) => dictionaries[locale]
