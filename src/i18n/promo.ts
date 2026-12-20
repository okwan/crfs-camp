import type { Locale } from './config'

const en = {
  watch: 'Watch',
  watchTitle: 'Watch and meet the team',
  watchIntro: 'Trailers, music videos and behind-the-scenes clips from our performance team.',
  noVideos: 'Videos are coming soon.',
  play: 'Play {title}',
  kindTrailer: 'Trailer',
  kindMusic: 'Music video',
  kindBts: 'Behind the scenes',
  team: 'Meet the performance team',
  teamIntro: 'The dancers, singers and actors who lead camp.',
  seeAll: 'See all videos and the team',
  roleDancer: 'Dancer',
  roleSinger: 'Singer',
  roleActor: 'Actor',
  roleMusician: 'Musician',
  roleDirector: 'Director',
  donate: 'Donate',
  donateTitle: 'Help a child take the stage',
  donateIntro:
    'Every gift helps families who need respite and support to send their kids to camp. Thank you for giving.',
  onlineTitle: 'Give online',
  onlineBody: 'Donate by card on the CRFS website.',
  taxReceipt: 'Tax receipts are issued for donations of $20 or more.',
  onlineButton: 'Donate on the CRFS website',
  donateSponsor: 'Want to give something specific, like film equipment, team outfits or food?',
  donateSponsorLink: 'See what you can sponsor',
  etransferTitle: 'Send an e-transfer',
  etransferBody: 'Send it to this address and write “Donation” in the message.',
  cashTitle: 'Cash or cheque',
  copy: 'Copy',
  copied: 'Copied',
  donateNotSet: 'Donation details are on their way. Contact us in the meantime.',
  contact: 'Contact',
  contactTitle: 'Talk to us',
  contactIntro: 'Questions about camp, sign-up or payment? We’re happy to help.',
  campEmail: 'Camp questions',
  generalEmail: 'General enquiries',
  phone: 'Phone',
  website: 'CRFS website',
  privacy: 'We only use your details to run camp. Ask us any time to see or delete them.',
  skipIntro: 'Skip intro',
  posterTag: 'Summer camps',
  footerNav: 'More',
  mainNav: 'Main menu',
  photos: 'Photos',
}

const zh: typeof en = {
  watch: '观看',
  watchTitle: '观看视频，认识团队',
  watchIntro: '表演团队的预告片、音乐视频和幕后花絮。',
  noVideos: '视频即将上线。',
  play: '播放《{title}》',
  kindTrailer: '预告片',
  kindMusic: '音乐视频',
  kindBts: '幕后花絮',
  team: '认识表演团队',
  teamIntro: '带领营会的舞者、歌手和演员。',
  seeAll: '查看全部视频和团队',
  roleDancer: '舞者',
  roleSinger: '歌手',
  roleActor: '演员',
  roleMusician: '乐手',
  roleDirector: '导演',
  donate: '捐款',
  donateTitle: '帮助孩子登上舞台',
  donateIntro: '每一份捐款都能帮助需要喘息和支持的家庭送孩子参加营会。感谢您的支持。',
  onlineTitle: '在线捐款',
  onlineBody: '在 CRFS 网站上用银行卡捐款。',
  taxReceipt: '捐款 $20 或以上可获发退税收据。',
  onlineButton: '在 CRFS 网站上捐款',
  donateSponsor: '想赞助具体的项目，例如拍摄器材、团队服装或食物？',
  donateSponsorLink: '查看可赞助的项目',
  etransferTitle: '电子转账',
  etransferBody: '请转账到以下地址，并在留言中写“Donation”。',
  cashTitle: '现金或支票',
  copy: '复制',
  copied: '已复制',
  donateNotSet: '捐款方式即将公布。在此期间请与我们联系。',
  contact: '联系我们',
  contactTitle: '与我们联系',
  contactIntro: '关于营会、报名或付款有疑问？我们乐意帮助。',
  campEmail: '营会咨询',
  generalEmail: '一般咨询',
  phone: '电话',
  website: 'CRFS 网站',
  privacy: '我们只会将您的资料用于营会运作。您可以随时要求查看或删除。',
  skipIntro: '跳过片头',
  posterTag: '夏令营',
  footerNav: '更多',
  mainNav: '主菜单',
  photos: '照片',
}

export type PromoDictionary = typeof en

const dictionaries: Record<Locale, PromoDictionary> = { en, zh }

export const getPromoDictionary = (locale: Locale) => dictionaries[locale]

export const roleLabel = (t: PromoDictionary, role: string) =>
  ({ dancer: t.roleDancer, singer: t.roleSinger, actor: t.roleActor, musician: t.roleMusician, director: t.roleDirector })[
    role
  ] ?? role

export const kindLabel = (t: PromoDictionary, kind: string) =>
  ({ trailer: t.kindTrailer, music: t.kindMusic, bts: t.kindBts })[kind] ?? kind
