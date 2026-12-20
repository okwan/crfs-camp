/**
 * Local test data. Run with: pnpm seed
 *
 * Creates (or updates) test accounts, a published 2027 season, three sample camps
 * in English and Chinese, and contact/donation settings. Safe to run again.
 * Refuses to run in production.
 *
 * To load sample data onto a hosted test site, run it from your computer against that
 * site's database with a password of your own (the default one is public in this repo):
 *   DATABASE_URL=<hosted url> PAYLOAD_DB_PUSH=false SEED_PASSWORD=<something long> pnpm seed
 */
import config from '@payload-config'
import { getPayload } from 'payload'
import sharp from 'sharp'

import { DEFAULT_CHOICES } from '../star/options'

export const DEV_PASSWORD = 'camp2027!'

// Every seeded account gets this password.
const SEED_PASSWORD = process.env.SEED_PASSWORD || DEV_PASSWORD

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

// A sample week: [start, end, activity en, activity zh, place en, place zh]
type Slot = [string, string, string, string, string, string]
const sampleWeek: { theme: [string, string]; items: Slot[] }[] = [
  {
    theme: ['Welcome day', '欢迎日'],
    items: [
      ['09:00', '09:30', 'Drop-off and name tags', '签到、领取名牌', 'Front hall', '前厅'],
      ['09:30', '10:30', 'Warm-up games', '热身游戏', 'Main hall', '大厅'],
      ['10:30', '10:45', 'Snack break', '茶点时间', 'Main hall', '大厅'],
      ['10:45', '12:00', 'Meet the performance team', '认识表演团队', 'Stage', '舞台'],
      ['12:00', '12:45', 'Lunch (bring your own)', '午餐（请自备）', 'Fellowship room', '团契室'],
      ['12:45', '14:30', 'Singing', '歌唱', 'Music room', '音乐室'],
      ['14:30', '15:00', 'Pick-up', '接孩子', 'Front hall', '前厅'],
    ],
  },
  {
    theme: ['Dance day', '舞蹈日'],
    items: [
      ['09:00', '09:30', 'Drop-off', '签到', 'Front hall', '前厅'],
      ['09:30', '12:00', 'Learn the group dance', '学习集体舞', 'Main hall', '大厅'],
      ['12:00', '12:45', 'Lunch', '午餐', 'Fellowship room', '团契室'],
      ['12:45', '14:30', 'Costumes and props', '服装和道具', 'Craft room', '手工室'],
      ['14:30', '15:00', 'Pick-up', '接孩子', 'Front hall', '前厅'],
    ],
  },
  {
    theme: ['Acting day', '戏剧日'],
    items: [
      ['09:00', '09:30', 'Drop-off', '签到', 'Front hall', '前厅'],
      ['09:30', '12:00', 'Scenes and lines', '排练场景和台词', 'Stage', '舞台'],
      ['12:00', '12:45', 'Lunch', '午餐', 'Fellowship room', '团契室'],
      ['12:45', '14:30', 'Park games', '公园游戏', 'Park next door', '隔壁公园'],
      ['14:30', '15:00', 'Pick-up', '接孩子', 'Front hall', '前厅'],
    ],
  },
  {
    theme: ['Dress rehearsal', '彩排日'],
    items: [
      ['09:00', '09:30', 'Drop-off', '签到', 'Front hall', '前厅'],
      ['09:30', '12:00', 'Full run-through', '完整彩排', 'Stage', '舞台'],
      ['12:00', '12:45', 'Lunch', '午餐', 'Fellowship room', '团契室'],
      ['12:45', '14:30', 'Build-A-Star time', '创造明星时间', 'Music room', '音乐室'],
      ['14:30', '15:00', 'Pick-up', '接孩子', 'Front hall', '前厅'],
    ],
  },
  {
    theme: ['Showcase', '汇报演出'],
    items: [
      ['09:00', '09:30', 'Drop-off', '签到', 'Front hall', '前厅'],
      ['09:30', '12:00', 'Final rehearsal', '最后排练', 'Stage', '舞台'],
      ['12:00', '13:00', 'Lunch', '午餐', 'Fellowship room', '团契室'],
      ['13:30', '14:30', 'Showcase for families', '家庭汇报演出', 'Stage', '舞台'],
      ['14:30', '15:00', 'Pick-up and goodbyes', '接孩子、道别', 'Front hall', '前厅'],
    ],
  },
]

const sampleSchedule = (lang: 0 | 1) =>
  sampleWeek.map((d, i) => ({
    day: i + 1,
    theme: d.theme[lang],
    items: d.items.map((it) => ({ start: it[0], end: it[1], activity: it[2 + lang], place: it[4 + lang] })),
  }))

async function seed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed test data in production.')
  }
  const dbHost = (() => {
    try {
      return new URL(process.env.DATABASE_URL || '').hostname
    } catch {
      return ''
    }
  })()
  const isLocalDb = ['localhost', '127.0.0.1', '::1', ''].includes(dbHost)
  if (!isLocalDb && (!process.env.SEED_PASSWORD || process.env.SEED_PASSWORD === DEV_PASSWORD)) {
    throw new Error('Seeding a hosted database: set SEED_PASSWORD to a private password first.')
  }
  if (!isLocalDb && process.env.PAYLOAD_DB_PUSH !== 'false') {
    throw new Error('Seeding a hosted database: set PAYLOAD_DB_PUSH=false so its schema is left to migrations.')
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
    const data = { ...u, password: SEED_PASSWORD }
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
  await payload.delete({ collection: 'attendance', where: { 'camp.season': { equals: season.id } } })
  await payload.delete({ collection: 'photos', where: { 'camp.season': { equals: season.id } } })
  await payload.delete({ collection: 'registrations', where: { 'camp.season': { equals: season.id } } })
  await payload.delete({ collection: 'updates', where: { season: { equals: season.id } } })
  await payload.delete({ collection: 'camps', where: { season: { equals: season.id } } })
  for (const c of camps) {
    const { en, zh, ...rest } = c
    const doc = await payload.create({
      collection: 'camps',
      locale: 'en',
      data: { ...rest, ...en, season: season.id, leaders: [userIds.leader], schedule: sampleSchedule(0) },
    })
    // Same days and rows, with the Chinese text: keep the row ids so only the language changes.
    const zhSchedule = sampleSchedule(1)
    await payload.update({
      collection: 'camps',
      id: doc.id,
      locale: 'zh',
      data: {
        ...zh,
        schedule: (doc.schedule ?? []).map((d, i) => ({
          ...d,
          theme: zhSchedule[i].theme,
          items: (d.items ?? []).map((it, j) => ({ ...it, ...zhSchedule[i].items[j] })),
        })),
      },
    })
    log(`camp ${en.name}`)
  }

  // Sample performance team (placeholder people: replace in the CMS)
  await payload.delete({ collection: 'performers', where: { bio: { like: 'SAMPLE' } } })
  const team = [
    ['Avery Chan', 'director', 'SAMPLE: Directs the summer showcase and loves a big finale.', 'SAMPLE：负责夏季汇报演出，最爱盛大的结尾。'],
    ['Jordan Wu', 'dancer', 'SAMPLE: Teaches hip hop and musical theatre dance.', 'SAMPLE：教授街舞和音乐剧舞蹈。'],
    ['Mei Lin', 'singer', 'SAMPLE: Leads warm-ups and the camp choir.', 'SAMPLE：带领热身和营会合唱团。'],
    ['Sam Okafor', 'actor', 'SAMPLE: Runs improv games and scene work.', 'SAMPLE：带领即兴游戏和场景排练。'],
  ] as const
  for (const [i, [name, role, en, zh]] of team.entries()) {
    const doc = await payload.create({
      collection: 'performers',
      locale: 'en',
      data: { name, role, bio: en, order: i, active: true },
    })
    await payload.update({ collection: 'performers', id: doc.id, locale: 'zh', data: { bio: zh } })
  }
  log('sample performance team')

  // Build-A-Star: a 2027 contest open now, with a few sample approved stars
  const contestData = {
    name: 'Build-A-Star 2027',
    year: 2027,
    theme: 'Stars of the summer stage',
    entriesOpen: '2026-12-01T16:00:00.000Z',
    entriesClose: '2027-05-31T06:59:00.000Z',
    votingOpens: '2027-06-01T16:00:00.000Z',
    votingCloses: '2027-06-20T06:59:00.000Z',
    generationsPerAccount: 10,
    votesPerAccount: 3,
    resultsPublished: false,
  }
  const contestFound = await payload.find({ collection: 'contests', where: { year: { equals: 2027 } }, limit: 1 })
  const contest = contestFound.docs[0]
    ? await payload.update({ collection: 'contests', id: contestFound.docs[0].id, locale: 'en', data: contestData })
    : await payload.create({ collection: 'contests', locale: 'en', data: contestData })
  await payload.update({
    collection: 'contests',
    id: contest.id,
    locale: 'zh',
    data: { name: '2027 创造明星大赛', theme: '夏日舞台之星' },
  })
  await payload.delete({ collection: 'stars', where: { contest: { equals: contest.id } } })
  const sampleStars = [
    ['Sparkle Twirlington', 'Ava', 'Let’s light up the stage!', { performerType: 'dancer', skin: 1, hairStyle: 'curly', hairColour: 1, outfit: 1, accent: 4, accessory: 'none', move: 'spin', funFact: 'pancakes' }],
    ['Melody Highnote', 'Leo', 'Shine on, friends!', { performerType: 'singer', skin: 3, hairStyle: 'long', hairColour: 0, outfit: 2, accent: 0, accessory: 'mic', move: 'highnote', funFact: 'shower' }],
    ['Ziggy Encore', 'Mia', 'Big smiles, big stage!', { performerType: 'actor', skin: 0, hairStyle: 'spiky', hairColour: 3, outfit: 5, accent: 4, accessory: 'tophat', move: 'dramatic', funFact: 'dragon' }],
    ['Luna Quickstep', 'Kai', 'Ready, set, sparkle!', { performerType: 'dancer', skin: 4, hairStyle: 'pigtails', hairColour: 7, outfit: 3, accent: 8, accessory: 'bow', move: 'cartwheel', funFact: 'rain' }],
  ] as const
  for (const [starName, creatorName, catchphrase, look] of sampleStars) {
    await payload.create({
      collection: 'stars',
      data: {
        contest: contest.id,
        guardian: userIds.parent,
        status: 'approved',
        starName,
        creatorName,
        catchphrase,
        bioEn: `SAMPLE: ${starName} is a star who makes every audience cheer.`,
        bioZh: `SAMPLE：${starName}是一位让每位观众都欢呼的明星。`,
        choices: { creatorName, ...look, detail: '' },
        writtenBy: 'builtin',
        generations: 0,
      },
    })
  }
  log('Build-A-Star 2027 contest with sample stars')

  // Star-profile prizes: a few new items each camp day, the same for every child.
  await payload.delete({ collection: 'daily-unlocks', where: { id: { exists: true } } })
  const unlockPlan: [string, string[], string?, string?][] = [
    ['2027-07-05', ['accessory:crown', 'eyes:sparkle', 'effect:hearts'], 'Welcome day! Everyone met their group and learned our camp song.', '欢迎日！大家认识了自己的小组，还学会了营歌。'],
    ['2027-07-06', ['accessory:headphones', 'stage:ocean', 'move:fingerheart'], 'We started our first K-pop dance today.', '今天我们开始学第一支 K-pop 舞蹈。'],
    ['2027-07-07', ['outfitStyle:jacket', 'pattern:stars', 'mouth:sing']],
    ['2027-07-08', ['accessory:glasses', 'stage:galaxy', 'move:pointstep']],
    ['2027-07-09', ['outfitStyle:sequin', 'effect:confetti', 'eyes:starry'], 'Showcase day: thank you for coming to watch!', '汇演日：谢谢你们来观看！'],
    ['2027-07-19', ['accessory:tophat', 'stage:candy', 'move:bodywave']],
    ['2027-07-20', ['outfitStyle:tux', 'pattern:dots', 'eyes:wink']],
    ['2027-07-21', ['accessory:cap', 'stage:gold', 'move:moonwalk']],
    ['2027-07-22', ['outfitStyle:hoodie', 'effect:bubbles', 'mouth:grin']],
    ['2027-07-23', ['accessory:mask', 'stage:sunset', 'move:jazzhands']],
  ]
  for (const [date, items, en, zh] of unlockPlan) {
    const doc = await payload.create({
      collection: 'daily-unlocks',
      locale: 'en',
      data: { unlocksOn: `${date}T19:00:00.000Z`, items: items as never, message: en },
    })
    if (zh) await payload.update({ collection: 'daily-unlocks', id: doc.id, locale: 'zh', data: { message: zh } })
  }
  log(`${unlockPlan.length} days of star-profile unlocks`)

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
      // Sam's own star profile (only open picks, so it saves on any day).
      avatar: { ...DEFAULT_CHOICES, creatorName: 'Sam', body: 'boy', hairStyle: 'spiky', hairColour: 0, skin: 2, outfit: 0, accent: 4 },
      avatarSavedAt: new Date().toISOString(),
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

  // A few more families in the first camp, so the leaders' roll call has a real-looking list
  const more = [
    ['Grace Lee', 'grace.lee', '604-555-0111', 'Ethan', 'Lee', '2019-02-03', '', true],
    ['Wei Zhang', 'wei.zhang', '604-555-0122', 'Lily', 'Zhang', '2017-11-20', 'Dairy', true],
    ['Maria Santos', 'maria.santos', '604-555-0133', 'Noah', 'Santos', '2018-08-09', '', false],
    ['Ji-woo Park', 'jiwoo.park', '604-555-0144', 'Hana', 'Park', '2019-06-30', 'Bee stings (EpiPen in bag)', true],
  ] as const
  for (const [guardianName, handle, phone, first, last, dob, allergies, photos] of more) {
    const email = `${handle}@crfs.test`
    const found = await payload.find({ collection: 'users', where: { email: { equals: email } }, limit: 1 })
    const data = { email, name: guardianName, phone, role: 'parent' as const, password: SEED_PASSWORD }
    const g = found.docs[0]
      ? await payload.update({ collection: 'users', id: found.docs[0].id, data })
      : await payload.create({ collection: 'users', data })
    await payload.delete({ collection: 'campers', where: { guardian: { equals: g.id } } })
    const kid = await payload.create({
      collection: 'campers',
      data: {
        guardian: g.id,
        firstName: first,
        lastName: last,
        dateOfBirth: `${dob}T00:00:00.000Z`,
        allergies,
        emergencyContact: { name: `${guardianName.split(' ')[0]}'s sibling`, relationship: 'Uncle', phone },
      },
    })
    await payload.create({
      collection: 'registrations',
      data: {
        ticketCode: `CRFS-${handle.slice(0, 4).toUpperCase()}${first.slice(0, 2).toUpperCase()}`,
        status: 'paid',
        camper: kid.id,
        camp: firstCamp.id,
        guardian: g.id,
        fee: firstCamp.price,
        language: handle === 'wei.zhang' ? 'zh' : 'en',
        consent: { photos, video: photos },
        waiver: { signedName: guardianName, signedAt: new Date().toISOString(), version: 'sample-1' },
      },
    })
  }
  log(`${more.length} more sample families in ${firstCamp.name}`)

  // Sample updates (not emailed: emailFamilies is off)
  const samples = [
    {
      urgent: false,
      camps: [] as number[],
      en: {
        title: 'What to bring each day',
        body: 'A labelled water bottle, a nut-free lunch and snack, and shoes your child can dance in.\n\nPlease leave toys and electronics at home.',
      },
      zh: {
        title: '每天需要带的物品',
        body: '贴好名字的水瓶、不含坚果的午餐和零食，以及适合跳舞的鞋子。\n\n请不要带玩具和电子产品。',
      },
    },
    {
      urgent: true,
      camps: [firstCamp.id],
      en: {
        title: 'Day 3: park games move indoors if it rains',
        body: 'If it rains on Wednesday we’ll play in the main hall instead. Pick-up stays at 2:30 p.m.',
      },
      zh: {
        title: '第 3 天：如遇下雨，公园游戏改在室内',
        body: '如果周三下雨，我们会改在大厅活动。接孩子时间仍是下午 2:30。',
      },
    },
  ]
  for (const u of samples) {
    const doc = await payload.create({
      collection: 'updates',
      locale: 'en',
      data: { ...u.en, urgent: u.urgent, camps: u.camps, season: season.id, emailFamilies: false },
    })
    await payload.update({ collection: 'updates', id: doc.id, locale: 'zh', data: u.zh })
  }
  log('sample updates')

  // Placeholder album photos (drawn here, no real children). Skipped for a hosted database that
  // keeps files on its own disk (no S3_BUCKET): they would be saved on this computer instead.
  const palette = isLocalDb || process.env.S3_BUCKET ? [
    ['#0f3946', '#fec96b'],
    ['#3fa9cc', '#ffffff'],
    ['#cc969f', '#292929'],
    ['#65bc7b', '#0f3946'],
    ['#fec96b', '#0f3946'],
    ['#292929', '#cc969f'],
  ] : []
  const captions = ['Warm-up games', 'Learning the group dance', 'Costume day', 'Scenes and lines', 'Dress rehearsal', 'Showcase bows']
  for (const [i, [bg, fg]] of palette.entries()) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200">
      <rect width="1600" height="1200" fill="${bg}"/>
      <polygon fill="${fg}" opacity="0.9" transform="translate(800 520) scale(${6 + i})"
        points="0,-30 9,-9 31,-9 13,5 20,27 0,13 -20,27 -13,5 -31,-9 -9,-9"/>
      <text x="800" y="1080" fill="${fg}" font-family="sans-serif" font-size="72" font-weight="700" text-anchor="middle">SAMPLE PHOTO ${i + 1}</text>
    </svg>`
    const data = await sharp(Buffer.from(svg)).jpeg({ quality: 80 }).toBuffer()
    await payload.create({
      collection: 'photos',
      data: {
        camp: firstCamp.id,
        caption: captions[i],
        consentConfirmed: true,
        // Spread over the first days of camp, so the album shows its day headings.
        createdAt: new Date(new Date(firstCamp.startDate).getTime() + Math.floor(i / 2) * 864e5 + 3 * 36e5).toISOString(),
      },
      file: { data, mimetype: 'image/jpeg', name: `sample-${i + 1}.jpg`, size: data.length },
    })
  }
  log(`${palette.length} sample photos in ${firstCamp.name}`)

  log(`done. Log in at /admin with any test account and the seed password`)
}

await seed()
process.exit(0)
