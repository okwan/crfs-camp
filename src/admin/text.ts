/** Words on the CMS's own screens (home page, buttons), in English and Simplified Chinese. */
const en = {
  home: {
    hi: (name: string) => `Hi ${name}`,
    hiThere: 'Hi there',
    draft: 'Draft: families can’t see it yet',
    noSeason: 'No season yet',
    openSite: 'Open the site',
    needsYou: 'Needs you',
    waiting: (n: number): string => (n === 1 ? 'sign-up waiting for an e-transfer' : 'sign-ups waiting for an e-transfer'),
    waitingDone: 'No sign-ups waiting for payment',
    refunds: (n: number): string => (n === 1 ? 'refund to send' : 'refunds to send'),
    refundsDone: 'No refunds to send',
    stars: (n: number): string => (n === 1 ? 'Build-A-Star entry to approve' : 'Build-A-Star entries to approve'),
    starsDone: 'No stars waiting for approval',
    quick: 'Quick actions',
    postUpdate: 'Post an update',
    addPhotos: 'Add photos',
    attendance: 'Take attendance',
    addCamp: 'Add a camp',
    addSeason: 'Set up a season',
    campsThisSeason: 'Camps this season',
    yourCamps: 'Your camps',
    noCamps: 'This season has no camps yet.',
    startHere: 'Start here: set up a season (like “Summer 2027”), then add its camps.',
    noLeaderCamps: 'You aren’t a leader of any camp this season yet. An organizer adds you on the camp’s page.',
    signedUp: 'signed up',
    paid: (n: number) => `${n} paid`,
    waitingShort: (n: number) => `${n} waiting to pay`,
    seeSignups: 'Sign-ups',
    editCamp: 'Edit camp & schedule',
    download: 'Download list',
    everythingElse: 'Everything else',
    groupSignups: 'Sign-ups',
    allSignups: 'All sign-ups',
    children: 'Children (allergies, medical, contacts)',
    signupSettings: 'Sign-up settings (waiver, e-transfer)',
    groupCamps: 'Camps',
    camps: 'Camps & schedules',
    seasons: 'Seasons (copy to next year)',
    updates: 'Updates to families',
    photos: 'Photos',
    groupStar: 'Build-A-Star',
    stars_: 'Stars',
    contests: 'Contest dates & winners',
    votes: 'Votes',
    groupSite: 'Website & people',
    performers: 'Performance team',
    videos: 'Videos',
    contact: 'Contact and donations',
    people: 'People & roles (organizers, leaders, parents)',
    help: 'Not sure how to do something?',
    guide: 'Open the organizer guide',
  },
}

type Text = typeof en

const zh: Text = {
  home: {
    hi: (name: string) => `${name}，你好`,
    hiThere: '你好',
    draft: '草稿：家长还看不到',
    noSeason: '还没有营期季',
    openSite: '打开网站',
    needsYou: '待办',
    waiting: () => '个报名在等电子转账',
    waitingDone: '没有等待付款的报名',
    refunds: () => '笔退款待处理',
    refundsDone: '没有待处理的退款',
    stars: () => '个 Build-A-Star 作品待审核',
    starsDone: '没有待审核的明星',
    quick: '快捷操作',
    postUpdate: '发布通知',
    addPhotos: '上传照片',
    attendance: '点名',
    addCamp: '新增营队',
    addSeason: '建立营期季',
    campsThisSeason: '本季营队',
    yourCamps: '你负责的营队',
    noCamps: '本季还没有营队。',
    startHere: '从这里开始：先建立一个营期季（例如“2027 夏季”），再添加营队。',
    noLeaderCamps: '本季你还不是任何营队的领袖。组织者可在营队页面把你加进来。',
    signedUp: '人已报名',
    paid: (n: number) => `${n} 人已付款`,
    waitingShort: (n: number) => `${n} 人待付款`,
    seeSignups: '报名名单',
    editCamp: '编辑营队和日程',
    download: '下载名单',
    everythingElse: '其他',
    groupSignups: '报名',
    allSignups: '全部报名',
    children: '孩子（过敏、医疗、紧急联系人）',
    signupSettings: '报名设置（免责声明、电子转账）',
    groupCamps: '营队',
    camps: '营队和日程',
    seasons: '营期季（复制到明年）',
    updates: '给家长的通知',
    photos: '照片',
    groupStar: 'Build-A-Star',
    stars_: '明星作品',
    contests: '比赛日期和获奖者',
    votes: '投票',
    groupSite: '网站和人员',
    performers: '表演团队',
    videos: '视频',
    contact: '联系方式和捐款',
    people: '人员和角色（组织者、领袖、家长）',
    help: '不确定怎么操作？',
    guide: '打开组织者指南',
  },
}

export const adminText = (lang: string): Text => (lang === 'zh' ? zh : en)

/** Words for the sign-up list and page (status pills, Mark paid, search). */
export const signupText = (lang: string) =>
  lang === 'zh'
    ? {
        status: { awaiting_payment: '待付款', paid: '已付款', cancelled: '已取消' } as Record<string, string>,
        markPaid: '标记为已付款',
        confirm: '确认已收到款项？会给家长发邮件',
        yes: '是，已付款',
        cancel: '取消',
        saving: '保存中…',
        failed: '没有保存成功，请再试一次。',
        all: '全部',
        allCamps: '所有营队',
        waitingBox: (fee: string, code: string) => `等待电子转账 ${fee}，参考号 ${code}。收到后点下面的按钮。`,
        orderBox: (fee: string, code: string, n: number) => `这个家庭用一笔电子转账 ${fee} 支付 ${n} 份报名，参考号 ${code}。收到后点下面的按钮，会一起标记。`,
        markAllPaid: (n: number) => (n === 1 ? '标记为已付款' : `${n} 份全部标记为已付款`),
        confirmOrder: (fee: string, n: number) => `确认已收到 ${fee}？${n} 份报名会一起标记为已付款，并给家长发一封邮件`,
        paidBox: (when: string) => `已于 ${when} 付款。家长已收到确认邮件。`,
        refundBox: (fee: string) => `付款后已取消。请通过电子转账给家长退款 ${fee}，然后点下面的按钮。`,
        markRefunded: '标记为已退款',
        refundedBox: (when: string) => `已取消，已于 ${when} 退款。`,
      }
    : {
        status: { awaiting_payment: 'Waiting for payment', paid: 'Paid', cancelled: 'Cancelled' } as Record<string, string>,
        markPaid: 'Mark paid',
        confirm: 'Money received? This emails the family.',
        yes: 'Yes, paid',
        cancel: 'Cancel',
        saving: 'Saving…',
        failed: 'That didn’t save. Please try again.',
        all: 'All',
        allCamps: 'All camps',
        waitingBox: (fee: string, code: string) => `Waiting for an e-transfer of ${fee} with reference ${code}. When it arrives, press the button.`,
        orderBox: (fee: string, code: string, n: number) =>
          n === 1
            ? `Waiting for an e-transfer of ${fee} with reference ${code}. When it arrives, press the button.`
            : `This family pays for ${n} sign-ups with one e-transfer of ${fee}, reference ${code}. When it arrives, press the button to mark them all.`,
        markAllPaid: (n: number) => (n === 1 ? 'Mark paid' : `Mark all ${n} paid`),
        confirmOrder: (fee: string, n: number) =>
          n === 1 ? `Received ${fee}? This emails the family.` : `Received ${fee}? This marks ${n} sign-ups paid and emails the family once.`,
        paidBox: (when: string) => `Paid on ${when}. The family got a confirmation email.`,
        refundBox: (fee: string) => `Cancelled after paying. Send the family their ${fee} back by e-transfer, then press the button.`,
        markRefunded: 'Mark refunded',
        refundedBox: (when: string) => `Cancelled, and refunded on ${when}.`,
      }

/** Words for posting an update (email families, test email, confirm). */
export const updateText = (lang: string) =>
  lang === 'zh'
    ? {
        checkbox: '保存时给这些家庭发邮件',
        reaches: (n: number) => (n ? `会发给 ${n} 个家庭。` : '目前没有家庭会收到（这些营队还没有人报名）。'),
        chinese: (n: number) => `其中 ${n} 个家庭看中文：在右上角把“编辑语言”换成“简体中文”来写中文版，否则他们会收到英文版。`,
        test: '先发一封测试邮件给我',
        testing: '发送中…',
        testSent: (to: string) => `测试邮件已发到 ${to}。`,
        testFailed: '没发出去。请先写好标题和内容。',
        askTitle: (n: number) => `现在给 ${n} 个家庭发邮件？`,
        askBody: '发出后无法撤回。之后再修改通知也不会重发。',
        yesSend: '保存并发送',
        saveOnly: '只保存，不发邮件',
        cancel: '取消',
        save: '保存',
      }
    : {
        checkbox: 'Email these families when I save',
        reaches: (n: number) => (n ? `This reaches ${n} ${n === 1 ? 'family' : 'families'}.` : 'Nobody would get it yet (no sign-ups in these camps).'),
        chinese: (n: number) => `${n} of them read Chinese: switch “Writing in” (top right) to 简体中文 to write their version, or they’ll get this one.`,
        test: 'Send a test to me first',
        testing: 'Sending…',
        testSent: (to: string) => `Test sent to ${to}.`,
        testFailed: 'That didn’t send. Write a title and a message first.',
        askTitle: (n: number) => `Email ${n} ${n === 1 ? 'family' : 'families'} now?`,
        askBody: 'This can’t be undone. Editing the update later won’t send it again.',
        yesSend: 'Save and send',
        saveOnly: 'Save without emailing',
        cancel: 'Cancel',
        save: 'Save',
      }

/** Words for reviewing a Build-A-Star entry. */
export const starText = (lang: string) =>
  lang === 'zh'
    ? {
        by: (name: string) => `作者：${name}`,
        storyEn: '故事（英文）',
        storyZh: '故事（中文）',
        noStory: '（还没有故事）',
        check: '请先看看名字、故事和图片，确认适合公开。',
        approve: '✓ 通过，放进展览',
        reject: '✗ 不通过',
        saving: '保存中…',
        status: { draft: '草稿（还在玩）', submitted: '等待审核', approved: '已通过（公开）', rejected: '未通过' } as Record<string, string>,
        next: (n: number) => `下一个待审核（还有 ${n} 个）→`,
        done: '全部审核完了，回到首页',
        open: '在网站上打开 ↗',
      }
    : {
        by: (name: string) => `by ${name}`,
        storyEn: 'Story (English)',
        storyZh: 'Story (Chinese)',
        noStory: '(no story yet)',
        check: 'Check the name, story and picture are fine to show publicly.',
        approve: '✓ Approve: show in the gallery',
        reject: '✗ Not approved',
        saving: 'Saving…',
        status: { draft: 'Draft (still playing)', submitted: 'Waiting for approval', approved: 'Approved (public)', rejected: 'Not approved' } as Record<string, string>,
        next: (n: number) => `Next star waiting (${n} left) →`,
        done: 'All caught up. Back to the home page',
        open: 'Open on the site ↗',
      }

/** Words for copying a season to next year. */
export const seasonText = (lang: string) =>
  lang === 'zh'
    ? {
        title: '准备明年',
        explain: '把这个营期季和所有营队（日程、价格、领袖、中英文内容）复制到明年，作为草稿。日期往后推 52 周（同一个星期几）。报名、照片和通知不会复制。',
        button: '复制到明年',
        working: '复制中…',
        done: (n: number, year: number) => `已建立 ${year} 草稿，包含 ${n} 个营队。请检查日期后再发布。`,
        open: '打开新的营期季 →',
        exists: (year: number) => `${year} 年的营期季已经存在。`,
        failed: '没有复制成功，请再试一次。',
      }
    : {
        title: 'Get ready for next year',
        explain: 'Copies this season and all its camps (schedules, prices, leaders, English and Chinese) to next year as a draft. Dates move 52 weeks on, so camps keep their weekday. Sign-ups, photos and updates stay here.',
        button: 'Copy to next year',
        working: 'Copying…',
        done: (n: number, year: number) => `${year} is ready as a draft with ${n} ${n === 1 ? 'camp' : 'camps'}. Check the dates, then publish.`,
        open: 'Open the new season →',
        exists: (year: number) => `There’s already a ${year} season.`,
        failed: 'That didn’t copy. Please try again.',
      }

/** Words for deleting a family or a child with everything about them. */
export const eraseText = (lang: string) =>
  lang === 'zh'
    ? {
        title: { users: '删除这个家庭的资料', campers: '删除这个孩子的资料' },
        explain: '家长要求删除资料时使用。会永久删除：',
        counts: (c: { children: number; signups: number; marks: number; stars: number }) =>
          [c.children && `${c.children} 个孩子`, `${c.signups} 份报名`, `${c.marks} 条点名记录`, c.stars && `${c.stars} 个明星作品`].filter(Boolean).join('、'),
        photos: '营会照片不会自动删除：请在“照片”中查找并删除有这个孩子的照片。',
        refund: (n: number) => `注意：还有 ${n} 笔退款没有处理。`,
        button: '永久删除…',
        ask: '确定吗？删除后无法恢复。',
        yes: '是，全部删除',
        cancel: '取消',
        working: '删除中…',
        failed: '没有删除成功，请再试一次。',
      }
    : {
        title: { users: 'Delete this family’s data', campers: 'Delete this child’s data' },
        explain: 'For when a parent asks. This permanently deletes:',
        counts: (c: { children: number; signups: number; marks: number; stars: number }) => {
          const n = (x: number, one: string, many = `${one}s`) => `${x} ${x === 1 ? one : many}`
          return [
            c.children && n(c.children, 'child', 'children'),
            n(c.signups, 'sign-up'),
            n(c.marks, 'attendance mark'),
            c.stars && n(c.stars, 'Build-A-Star entry', 'Build-A-Star entries'),
          ]
            .filter(Boolean)
            .join(', ')
        },
        photos: 'Camp photos aren’t deleted: find and delete any that show the child under Photos.',
        refund: (n: number) => `Careful: ${n} ${n === 1 ? 'refund hasn’t' : 'refunds haven’t'} been sent yet.`,
        button: 'Delete for good…',
        ask: 'Are you sure? This can’t be undone.',
        yes: 'Yes, delete everything',
        cancel: 'Cancel',
        working: 'Deleting…',
        failed: 'That didn’t delete. Please try again.',
      }

/** Words for the Photos list. */
export const photoText = (lang: string) =>
  lang === 'zh'
    ? {
        title: '上传照片',
        camp: '营队',
        pickCamp: '选择营队…',
        noCamps: '本季还没有营队。请先在“营队”中添加。',
        noConsent: (n: number): string => `这个营队有 ${n} 个孩子不同意拍照，请不要让他们出现在照片里：`,
        allConsent: '这个营队的孩子都同意拍照。',
        caption: '说明（可选，所有照片共用）',
        consent: '这些照片中的每个人都已同意拍照',
        drop: '把照片拖到这里，或',
        choose: '选择照片',
        dropHint: '可以一次选很多张。照片会先缩小并删除位置信息再上传。',
        needCamp: '请先选择营队。',
        needConsent: '请先勾选拍照同意。',
        uploading: (done: number, n: number): string => `正在上传第 ${done} / ${n} 张…`,
        uploaded: (n: number): string => `已上传 ${n} 张。`,
        failed: (n: number): string => `${n} 张上传失败，请重新选择这几张。`,
        viewAlbum: '在网站上查看相册 ↗',
        hidden: '对家长隐藏',
        shown: '家长可见',
      }
    : {
        title: 'Add photos',
        camp: 'Camp',
        pickCamp: 'Choose a camp…',
        noCamps: 'No camps this season yet. Add one under Camps first.',
        noConsent: (n: number): string =>
          `${n} ${n === 1 ? 'child' : 'children'} in this camp said no to photos. Keep them out of every shot:`,
        allConsent: 'Every child in this camp has photo consent.',
        caption: 'Caption (optional, for all of these photos)',
        consent: 'Everyone in these photos has photo consent',
        drop: 'Drop photos here, or',
        choose: 'Choose photos',
        dropHint: 'Pick as many as you like. They’re shrunk and their location data is removed before upload.',
        needCamp: 'Choose a camp first.',
        needConsent: 'Tick the photo consent box first.',
        uploading: (done: number, n: number): string => `Uploading ${done} of ${n}…`,
        uploaded: (n: number): string => `${n} ${n === 1 ? 'photo' : 'photos'} added.`,
        failed: (n: number): string => `${n} didn’t upload. Choose ${n === 1 ? 'it' : 'those'} again.`,
        viewAlbum: 'See the album on the site ↗',
        hidden: 'Hidden from families',
        shown: 'Families can see',
      }
