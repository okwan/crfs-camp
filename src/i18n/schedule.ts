import type { Locale } from './config'

const en = {
  nav: 'Schedule',
  title: 'Camp schedule',
  intro: 'What happens each day at camp. Times can change, so check the updates before you head out.',
  updates: 'Latest updates',
  noUpdates: 'No updates yet. We’ll post changes here and email families who signed up.',
  urgent: 'Important',
  allCamps: 'All camps',
  day: 'Day {n}',
  comingSoon: 'The day-by-day schedule for this camp is coming soon.',
  time: 'Time',
  activity: 'Activity',
  place: 'Where',
  noSeason: 'The next season’s camps haven’t been announced yet.',
  seeSchedule: 'See the camp schedule',
  campUpdates: 'Updates for this camp',
  posted: 'Posted {date}',
  emailSubject: 'CRFS camp update: {title}',
  emailSubjectUrgent: 'Important CRFS camp update: {title}',
  emailFooter: 'You’re getting this because you signed up a child for {camps}.',
  emailButton: 'See the schedule',
}

const zh: typeof en = {
  nav: '日程',
  title: '营会日程',
  intro: '营会每天的安排。时间可能会有变动，出发前请先查看最新通知。',
  updates: '最新通知',
  noUpdates: '暂无通知。如有变动，我们会在这里发布，并发送电子邮件给已报名的家庭。',
  urgent: '重要',
  allCamps: '所有营会',
  day: '第 {n} 天',
  comingSoon: '本营会的每日日程即将公布。',
  time: '时间',
  activity: '活动',
  place: '地点',
  noSeason: '下一季的营会尚未公布。',
  seeSchedule: '查看营会日程',
  campUpdates: '本营会通知',
  posted: '发布于 {date}',
  emailSubject: 'CRFS 营会通知：{title}',
  emailSubjectUrgent: 'CRFS 营会重要通知：{title}',
  emailFooter: '您收到此邮件，是因为您为孩子报名了{camps}。',
  emailButton: '查看日程',
}

export type ScheduleDictionary = typeof en

const dictionaries: Record<Locale, ScheduleDictionary> = { en, zh }

export const getScheduleDictionary = (locale: Locale) => dictionaries[locale]
