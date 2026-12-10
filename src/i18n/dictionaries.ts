import type { Locale } from './config'

const en = {
  siteTitle: 'CRFS Summer Camps',
  tagline: 'Sing, dance and act with us this summer.',
  signUp: 'Sign up',
  signUpSoon: 'Sign-up opens soon',
  camps: 'Camps',
  noCamps: 'Camp dates will be announced soon.',
  ages: 'Ages',
  fee: 'Fee',
  contact: 'Contact',
  campEmail: 'Camp email',
  generalEmail: 'General inquiries',
  phone: 'Phone',
  website: 'Website',
  donate: 'Donate',
  donateIntro: 'Your gift helps every child join in.',
  eTransfer: 'E-transfer',
  zeffy: 'Donate online with Zeffy',
  cashCheque: 'Cash or cheque',
  language: 'Language',
}

export type Dictionary = typeof en

const zh: Dictionary = {
  siteTitle: 'CRFS 夏令营',
  tagline: '这个夏天，和我们一起唱歌、跳舞、表演。',
  signUp: '报名',
  signUpSoon: '报名即将开始',
  camps: '营期',
  noCamps: '营期日期即将公布。',
  ages: '年龄',
  fee: '费用',
  contact: '联系我们',
  campEmail: '夏令营邮箱',
  generalEmail: '一般查询',
  phone: '电话',
  website: '网站',
  donate: '捐款',
  donateIntro: '您的捐款让每个孩子都能参加。',
  eTransfer: '电子转账',
  zeffy: '通过 Zeffy 在线捐款',
  cashCheque: '现金或支票',
  language: '语言',
}

const dictionaries: Record<Locale, Dictionary> = { en, zh }

export const getDictionary = (locale: Locale): Dictionary => dictionaries[locale]
