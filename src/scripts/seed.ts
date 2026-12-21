/**
 * Local test data. Run with: pnpm seed
 *
 * Creates (or updates) test accounts, a published 2027 season, the four weekly theme camps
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

// The four weekly themes of summer 2027 (Monday to Friday, 9 a.m. to 1 p.m.). Theme names and
// details are placeholders for CRFS to rename in the CMS.
const theme = (n: number, zhNum: string, start: string, end: string, minAge: number, maxAge: number, price = 150, capacity = 30) => ({
  en: {
    name: `Theme ${n}`,
    summary: `Week ${n} of camp: singing, dance and drama around this week’s theme.`,
    location: 'Richmond (venue to be confirmed)',
  },
  zh: {
    name: `主题${zhNum}`,
    summary: `营会第 ${n} 周：围绕本周主题唱歌、跳舞和表演。`,
    location: '列治文（场地待定）',
  },
  startDate: `${start}T16:00:00.000Z`,
  endDate: `${end}T16:00:00.000Z`,
  dailyStart: '09:00',
  dailyEnd: '13:00',
  minAge,
  maxAge,
  price,
  capacity,
})

const camps = [
  theme(1, '一', '2027-07-05', '2027-07-09', 6, 9),
  theme(2, '二', '2027-07-12', '2027-07-16', 6, 12),
  theme(3, '三', '2027-07-19', '2027-07-23', 9, 13),
  theme(4, '四', '2027-07-26', '2027-07-30', 12, 17, 180, 24),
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
      ['10:45', '11:45', 'Meet the performance team', '认识表演团队', 'Stage', '舞台'],
      ['11:45', '12:30', 'Singing', '歌唱', 'Music room', '音乐室'],
      ['12:30', '13:00', 'Pick-up', '接孩子', 'Front hall', '前厅'],
    ],
  },
  {
    theme: ['Dance day', '舞蹈日'],
    items: [
      ['09:00', '09:30', 'Drop-off', '签到', 'Front hall', '前厅'],
      ['09:30', '11:00', 'Learn the group dance', '学习集体舞', 'Main hall', '大厅'],
      ['11:00', '11:15', 'Snack break', '茶点时间', 'Main hall', '大厅'],
      ['11:15', '12:30', 'Costumes and props', '服装和道具', 'Craft room', '手工室'],
      ['12:30', '13:00', 'Pick-up', '接孩子', 'Front hall', '前厅'],
    ],
  },
  {
    theme: ['Acting day', '戏剧日'],
    items: [
      ['09:00', '09:30', 'Drop-off', '签到', 'Front hall', '前厅'],
      ['09:30', '11:00', 'Scenes and lines', '排练场景和台词', 'Stage', '舞台'],
      ['11:00', '11:15', 'Snack break', '茶点时间', 'Main hall', '大厅'],
      ['11:15', '12:30', 'Park games', '公园游戏', 'Park next door', '隔壁公园'],
      ['12:30', '13:00', 'Pick-up', '接孩子', 'Front hall', '前厅'],
    ],
  },
  {
    theme: ['Dress rehearsal', '彩排日'],
    items: [
      ['09:00', '09:30', 'Drop-off', '签到', 'Front hall', '前厅'],
      ['09:30', '11:00', 'Full run-through', '完整彩排', 'Stage', '舞台'],
      ['11:00', '11:15', 'Snack break', '茶点时间', 'Main hall', '大厅'],
      ['11:15', '12:30', 'Build-A-Star time', '创造明星时间', 'Music room', '音乐室'],
      ['12:30', '13:00', 'Pick-up', '接孩子', 'Front hall', '前厅'],
    ],
  },
  {
    theme: ['Showcase', '汇报演出'],
    items: [
      ['09:00', '09:30', 'Drop-off', '签到', 'Front hall', '前厅'],
      ['09:30', '11:00', 'Final rehearsal', '最后排练', 'Stage', '舞台'],
      ['11:00', '11:30', 'Snack break', '茶点时间', 'Main hall', '大厅'],
      ['11:30', '12:30', 'Showcase for families', '家庭汇报演出', 'Stage', '舞台'],
      ['12:30', '13:00', 'Pick-up and goodbyes', '接孩子、道别', 'Front hall', '前厅'],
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
        // The page CRFS's own site links to. Replace it in the CMS if CRFS moves it.
        donationUrl: 'https://crfsrichmond.ca/donate/',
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

  // Sponsor page: what can be sponsored, with drawn placeholder photos, and sample sponsor logos.
  // The words are a starting point for CRFS to edit; pictures and sponsors are marked SAMPLE.
  const drawPictures = isLocalDb || Boolean(process.env.S3_BUCKET)
  await payload.delete({ collection: 'sponsors', where: { name: { like: 'Sample' } } })
  await payload.delete({ collection: 'media', where: { alt: { like: 'SAMPLE' } } })
  const picture = async (svg: string, alt: string, name: string) => {
    if (!drawPictures) return null
    const data = await sharp(Buffer.from(svg)).png().toBuffer()
    const doc = await payload.create({
      collection: 'media',
      locale: 'en',
      data: { alt },
      file: { data, mimetype: 'image/png', name, size: data.length },
    })
    return doc.id
  }
  const scene = (bg: [string, string], art: string, label: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg[0]}"/><stop offset="1" stop-color="${bg[1]}"/></linearGradient></defs>
      <rect width="1200" height="900" fill="url(#g)"/>
      <g fill="none" stroke="#1f1b29" stroke-width="22" stroke-linejoin="round" stroke-linecap="round">${art}</g>
      <text x="600" y="840" fill="#1f1b29" font-family="sans-serif" font-size="44" font-weight="700" text-anchor="middle" opacity="0.7">${label}</text>
    </svg>`
  const art = {
    camera: '<rect x="330" y="300" width="440" height="280" rx="40" fill="#fff"/><circle cx="550" cy="440" r="90" fill="#8fd3ea"/><rect x="770" y="350" width="120" height="180" rx="20" fill="#fec96b"/><circle cx="420" cy="240" r="60" fill="#f2b8c8"/><circle cx="560" cy="240" r="60" fill="#f2b8c8"/>',
    mic: '<rect x="520" y="200" width="160" height="260" rx="80" fill="#fff"/><path d="M440 400 a160 160 0 0 0 320 0"/><path d="M600 560 v120 M500 690 h200"/><path d="M300 260 l60 30 M300 420 l60 -20 M900 260 l-60 30 M900 420 l-60 -20"/>',
    shirt: '<path d="M440 220 l-180 90 60 140 80 -40 v330 h400 v-330 l80 40 60 -140 -180 -90 q-60 70 -160 0 z" fill="#fff"/><path d="M560 470 l40 -60 40 60 -40 60 z" fill="#f2b8c8"/>',
    jacket: '<path d="M440 220 l-160 80 v460 h160 v-300 h320 v300 h160 v-460 l-160 -80 q-100 90 -160 0 q-60 90 -160 0 z" fill="#fff"/><path d="M600 300 v460" /><circle cx="680" cy="420" r="34" fill="#fec96b"/>',
    lunch: '<rect x="300" y="360" width="600" height="300" rx="40" fill="#fff"/><path d="M300 470 h600 M600 360 v300"/><circle cx="450" cy="560" r="50" fill="#f2b8c8"/><rect x="660" y="400" width="200" height="50" rx="25" fill="#a9e0b8"/><path d="M480 360 q0 -110 120 -110 q120 0 120 110"/>',
    fruit: '<circle cx="480" cy="480" r="150" fill="#fec96b"/><circle cx="720" cy="500" r="130" fill="#f2b8c8"/><path d="M480 330 q20 -80 90 -100 M720 370 q-10 -60 40 -100"/>',
  }
  const holo: [string, string][] = [['#8fd3ea', '#d9b8ef'], ['#f2b8c8', '#fdd98a'], ['#a9e0b8', '#b3c3f7']]
  const ways = [
    {
      en: { title: 'Film equipment', body: 'Cameras, microphones and lights so the kids can film their own music videos and the final show, and families can watch it again at home.', cost: '$500 buys a camera and microphone kit' },
      zh: { title: '拍摄器材', body: '摄像机、麦克风和灯光，让孩子们拍摄自己的音乐视频和结业演出，家人也可以在家重温。', cost: '$500 可购买一套摄像机和麦克风' },
      photos: [['camera', 'SAMPLE: a camera on a tripod'], ['mic', 'SAMPLE: a stage microphone']],
    },
    {
      en: { title: 'Team outfits', body: 'Matching T-shirts and show jackets for every camper and leader. Your logo can go on the sleeve.', cost: '$40 dresses one camper' },
      zh: { title: '团队服装', body: '为每位营员和领袖准备统一的 T 恤和演出外套。您的标志可以印在袖子上。', cost: '$40 可为一位营员置装' },
      photos: [['shirt', 'SAMPLE: a camp T-shirt'], ['jacket', 'SAMPLE: a show jacket']],
    },
    {
      en: { title: 'Food', body: 'Healthy snacks and lunches for a full morning of singing and dancing, with allergy-safe choices.', cost: '$150 feeds the whole camp for a day' },
      zh: { title: '食物', body: '健康的点心和午餐，让孩子们有力气唱歌跳舞一整个上午，并备有对过敏安全的选择。', cost: '$150 可供全营一天的饮食' },
      photos: [['lunch', 'SAMPLE: a packed lunch box'], ['fruit', 'SAMPLE: a bowl of fruit']],
    },
  ]
  const wayRows = []
  for (const [i, w] of ways.entries()) {
    const photos: number[] = []
    for (const [j, [key, alt]] of w.photos.entries()) {
      const id = await picture(scene(holo[i], art[key as keyof typeof art], 'SAMPLE PHOTO'), alt, `sample-sponsor-${i + 1}-${j + 1}.png`)
      if (id) photos.push(id as number)
    }
    wayRows.push({ ...w.en, photos })
  }
  const page = await payload.updateGlobal({
    slug: 'sponsor-page',
    locale: 'en',
    data: {
      intro: 'Businesses, churches and families make camp possible. Pick something to sponsor and we’ll thank you on this page and at the final show.',
      ways: wayRows,
    },
  })
  await payload.updateGlobal({
    slug: 'sponsor-page',
    locale: 'zh',
    data: {
      intro: '企业、教会和家庭的支持让营会得以举办。选择一个赞助项目，我们会在这个页面和结业演出上向您致谢。',
      ways: (page.ways ?? []).map((row, i) => ({ id: row.id, ...ways[i].zh })),
    },
  })
  const sampleSponsors = [
    ['Sample Bakery', '#fdd98a', 'Snacks for every camp day', '每天营会的点心'],
    ['Sample Print Shop', '#8fd3ea', 'Team T-shirts', '团队 T 恤'],
    ['Sample Family Foundation', '#f2b8c8', 'Film equipment', '拍摄器材'],
    ['Sample Music Store', '#a9e0b8', 'Microphones', '麦克风'],
  ] as const
  for (const [i, [name, colour, gaveEn, gaveZh]] of sampleSponsors.entries()) {
    const word = name.replace('Sample ', '')
    const logo = await picture(
      `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300">
        <circle cx="120" cy="150" r="84" fill="${colour}" stroke="#1f1b29" stroke-width="14"/>
        <text x="120" y="176" font-family="sans-serif" font-size="80" font-weight="800" fill="#1f1b29" text-anchor="middle">${word[0]}</text>
        <text x="236" y="140" font-family="sans-serif" font-size="46" font-weight="800" fill="#1f1b29">${word.split(' ')[0]}</text>
        <text x="236" y="196" font-family="sans-serif" font-size="34" fill="#625b70">SAMPLE LOGO</text>
      </svg>`,
      `SAMPLE: ${name} logo`,
      `sample-logo-${i + 1}.png`,
    )
    const doc = await payload.create({
      collection: 'sponsors',
      locale: 'en',
      data: { name, logo: logo ?? undefined, gave: gaveEn, order: i, active: true },
    })
    await payload.update({ collection: 'sponsors', id: doc.id, locale: 'zh', data: { gave: gaveZh } })
  }
  log('sponsor page and sample sponsors')

  log(`done. Log in at /admin with any test account and the seed password`)
}

await seed()
process.exit(0)
