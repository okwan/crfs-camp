/**
 * Local test data. Run with: pnpm seed
 *
 * Creates (or updates) test accounts, a published 2027 season, three sample camps
 * in English and Chinese, and contact/donation settings. Safe to run again.
 * Refuses to run in production.
 */
import config from '@payload-config'
import { getPayload } from 'payload'

export const DEV_PASSWORD = 'camp2027!'

const users = [
  { email: 'organizer@crfs.test', name: 'Olivia Organizer', role: 'organizer' },
  { email: 'leader@crfs.test', name: 'Leo Leader', role: 'leader' },
  { email: 'parent@crfs.test', name: 'Pat Parent', role: 'parent' },
] as const

const camps = [
  {
    en: {
      name: 'Junior Stars',
      summary: 'First steps on stage: movement games, songs and a short group piece.',
      location: 'Richmond (venue to be confirmed)',
    },
    zh: {
      name: '小小明星营',
      summary: '第一次登台：律动游戏、歌曲和一段小组表演。',
      location: '列治文（场地待定）',
    },
    startDate: '2027-07-05T16:00:00.000Z',
    endDate: '2027-07-09T16:00:00.000Z',
    minAge: 6,
    maxAge: 9,
    price: 150,
    capacity: 30,
  },
  {
    en: {
      name: 'Musical Theatre',
      summary: 'Learn a short musical number with song, dance and lines.',
      location: 'Richmond (venue to be confirmed)',
    },
    zh: {
      name: '音乐剧营',
      summary: '学习一段包含歌唱、舞蹈和台词的音乐剧片段。',
      location: '列治文（场地待定）',
    },
    startDate: '2027-07-19T16:00:00.000Z',
    endDate: '2027-07-23T16:00:00.000Z',
    minAge: 9,
    maxAge: 13,
    price: 150,
    capacity: 30,
  },
  {
    en: {
      name: 'Teen Performance Lab',
      summary: 'Write and stage your own piece with our performance team.',
      location: 'Richmond (venue to be confirmed)',
    },
    zh: {
      name: '青少年表演工作坊',
      summary: '与表演团队一起创作并排演自己的作品。',
      location: '列治文（场地待定）',
    },
    startDate: '2027-08-09T16:00:00.000Z',
    endDate: '2027-08-13T16:00:00.000Z',
    minAge: 12,
    maxAge: 17,
    price: 180,
    capacity: 24,
  },
]

async function seed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed test data in production.')
  }

  const payload = await getPayload({ config })
  const log = (msg: string) => payload.logger.info(`[seed] ${msg}`)

  // Accounts
  const userIds: Record<string, number> = {}
  for (const u of users) {
    const found = await payload.find({
      collection: 'users',
      where: { email: { equals: u.email } },
      limit: 1,
    })
    const data = { ...u, password: DEV_PASSWORD }
    const doc = found.docs[0]
      ? await payload.update({ collection: 'users', id: found.docs[0].id, data })
      : await payload.create({ collection: 'users', data })
    userIds[u.role] = doc.id
    log(`account ${u.email} (${u.role})`)
  }

  // Season
  const seasonFound = await payload.find({
    collection: 'seasons',
    where: { year: { equals: 2027 } },
    limit: 1,
  })
  const seasonData = {
    name: 'Summer 2027',
    year: 2027,
    status: 'published' as const,
    // Already open, so sign-up can be tried locally.
    signupOpens: '2026-12-01T16:00:00.000Z',
    signupCloses: '2027-06-15T16:00:00.000Z',
  }
  const season = seasonFound.docs[0]
    ? await payload.update({
        collection: 'seasons',
        id: seasonFound.docs[0].id,
        data: seasonData,
        locale: 'en',
      })
    : await payload.create({ collection: 'seasons', data: seasonData, locale: 'en' })
  await payload.update({
    collection: 'seasons',
    id: season.id,
    data: { name: '2027 夏季' },
    locale: 'zh',
  })
  log('season Summer 2027 (published)')

  // Camps: replace this season's camps with the samples
  await payload.delete({ collection: 'registrations', where: { 'camp.season': { equals: season.id } } })
  await payload.delete({ collection: 'camps', where: { season: { equals: season.id } } })
  for (const c of camps) {
    const { en, zh, ...rest } = c
    const doc = await payload.create({
      collection: 'camps',
      locale: 'en',
      data: { ...rest, ...en, season: season.id, leaders: [userIds.leader] },
    })
    await payload.update({ collection: 'camps', id: doc.id, locale: 'zh', data: zh })
    log(`camp ${en.name}`)
  }

  // Contact and donations
  await payload.updateGlobal({
    slug: 'site-settings',
    locale: 'en',
    data: {
      donate: {
        zeffyUrl: 'https://www.zeffy.com/',
        cashChequeNote: 'Hand it to a camp leader, or mail it to CRFS.',
      },
    },
  })
  await payload.updateGlobal({
    slug: 'site-settings',
    locale: 'zh',
    data: { donate: { cashChequeNote: '交给夏令营领袖，或邮寄给 CRFS。' } },
  })
  log('contact and donation settings')

  // Sign-up settings (sample wording only: CRFS must supply the real waiver)
  await payload.updateGlobal({
    slug: 'signup-settings',
    locale: 'en',
    data: {
      waiverVersion: 'sample-1',
      paymentEmail: 'payments@example.test',
      paymentNote: 'Please send payment within 7 days of signing up.',
      waiverText: [
        'SAMPLE WAIVER FOR TESTING ONLY. CRFS will replace this with its approved wording.',
        'I give permission for my child to take part in CRFS Summer Camp activities, including dance, singing, drama, games and outings.',
        'I understand that physical activity carries some risk of injury. I agree that CRFS, its staff and volunteers are not responsible for injuries except where caused by their negligence.',
        'In an emergency, I authorize camp leaders to seek medical treatment for my child if I cannot be reached.',
      ].join('\n\n'),
    },
  })
  await payload.updateGlobal({
    slug: 'signup-settings',
    locale: 'zh',
    data: {
      paymentNote: '请在报名后 7 天内付款。',
      waiverText: [
        '仅供测试的免责声明样本。CRFS 将替换为正式批准的文本。',
        '我同意我的孩子参加 CRFS 夏令营活动，包括舞蹈、歌唱、戏剧、游戏和外出活动。',
        '我明白体育活动有一定受伤风险。除因其疏忽造成的情况外，CRFS 及其员工和义工不对受伤负责。',
        '如遇紧急情况且无法联系到我，我授权营地领袖为我的孩子寻求医疗救治。',
      ].join('\n\n'),
    },
  })
  log('sign-up settings (sample waiver)')

  // A sample family with one sign-up, so organizers can see what arrives
  const parentId = userIds.parent
  await payload.update({
    collection: 'users',
    id: parentId,
    data: { name: 'Pat Parent', phone: '604-555-0100' },
  })
  await payload.delete({ collection: 'registrations', where: { guardian: { equals: parentId } } })
  await payload.delete({ collection: 'campers', where: { guardian: { equals: parentId } } })
  const camper = await payload.create({
    collection: 'campers',
    data: {
      guardian: parentId,
      firstName: 'Sam',
      lastName: 'Parent',
      dateOfBirth: '2018-05-14T00:00:00.000Z',
      allergies: 'Peanuts',
      emergencyContact: { name: 'Alex Parent', relationship: 'Aunt', phone: '604-555-0199' },
    },
  })
  const firstCamp = (
    await payload.find({ collection: 'camps', where: { season: { equals: season.id } }, sort: 'startDate', limit: 1 })
  ).docs[0]
  await payload.create({
    collection: 'registrations',
    data: {
      ticketCode: 'CRFS-SAMPLE',
      status: 'awaiting_payment',
      camper: camper.id,
      camp: firstCamp.id,
      guardian: parentId,
      fee: firstCamp.price,
      language: 'en',
      consent: { photos: true, video: false },
      waiver: { signedName: 'Pat Parent', signedAt: new Date().toISOString(), version: 'sample-1' },
    },
  })
  log('sample family: Pat Parent with Sam, ticket CRFS-SAMPLE')

  log(`done. Log in at /admin with any test account and password ${DEV_PASSWORD}`)
}

await seed()
process.exit(0)
