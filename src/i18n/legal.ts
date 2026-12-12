import type { Locale } from './config'

// Privacy policy and terms of use. DRAFT for the test site: CRFS should review and replace
// this wording before families sign up for real.
type Section = { heading: string; body: string[] }
type LegalPage = { title: string; intro: string; draftNote: string; updated: string; sections: Section[] }

const en: { privacy: LegalPage; terms: LegalPage; privacyLink: string; termsLink: string } = {
  privacyLink: 'Privacy',
  termsLink: 'Terms',
  privacy: {
    title: 'Privacy policy',
    intro:
      'CRFS (Christian Respite Family Service) runs this site for its summer camps. This page explains what we collect, why, and your choices.',
    draftNote: 'Draft for testing. CRFS will review this policy before camp sign-up opens.',
    updated: 'Last updated: December 2026',
    sections: [
      {
        heading: 'What we collect',
        body: [
          'Parents and guardians: name, email address, phone number, preferred language, and your Google account ID if you sign in with Google.',
          'Campers: name, date of birth, allergies, medical notes, support needs, emergency contact, photo and video consent, and the waiver you sign.',
          'During camp: attendance, camp photos taken by staff, Build-A-Star characters and votes.',
        ],
      },
      {
        heading: 'How we use it',
        body: [
          'Only to run camp: sign-ups and payments, keeping children safe, telling families about changes, and sharing camp photos with the families of that camp.',
          'We never sell your information or use it for advertising.',
        ],
      },
      {
        heading: 'Who can see it',
        body: [
          'Camp organizers, and camp leaders for their own camps. Camp photo albums are private to staff and families with a child in that camp. Build-A-Star characters show publicly only after an organizer approves them, with a first name or nickname only.',
          'Services that help us run the site: Render (hosting), Supabase (database and file storage), Resend (email) and Google (sign-in). Their servers may be outside Canada.',
        ],
      },
      {
        heading: 'Photos',
        body: [
          'We only share photos of children whose parents gave photo consent. Location data is removed from photos. Families lose access to an album after the date set for that camp.',
        ],
      },
      {
        heading: 'Your choices',
        body: [
          'You can ask us at any time to see, correct or delete your information or your child’s. Email camp@crfsrichmond.ca.',
        ],
      },
    ],
  },
  terms: {
    title: 'Terms of use',
    intro: 'By using this site you agree to these terms.',
    draftNote: 'Draft for testing. CRFS will review these terms before camp sign-up opens.',
    updated: 'Last updated: December 2026',
    sections: [
      {
        heading: 'Accounts',
        body: [
          'Accounts are for parents, guardians and camp staff. Children don’t sign in. Keep your sign-in email private, and tell us if someone else used your account.',
        ],
      },
      {
        heading: 'Sign-ups and payment',
        body: [
          'A camp spot is confirmed once your e-transfer is received and marked paid. The waiver you sign during sign-up applies to camp activities.',
        ],
      },
      {
        heading: 'Photos and content',
        body: [
          'Camp photos are for your family’s personal use. Please don’t post photos of other children without their parents’ permission.',
          'Build-A-Star names and stories must be kind. Organizers may decline or remove any star or vote.',
        ],
      },
      {
        heading: 'Contact',
        body: ['Questions: camp@crfsrichmond.ca.'],
      },
    ],
  },
}

const zh: typeof en = {
  privacyLink: '隐私',
  termsLink: '条款',
  privacy: {
    title: '隐私政策',
    intro: 'CRFS（Christian Respite Family Service）为夏令营运营本网站。本页说明我们收集哪些资料、用途以及您的选择。',
    draftNote: '测试用草稿。夏令营报名开放前，CRFS 会审阅本政策。',
    updated: '最后更新：2026 年 12 月',
    sections: [
      {
        heading: '我们收集的资料',
        body: [
          '家长或监护人：姓名、电邮、电话、偏好语言；如使用 Google 登录，还有您的 Google 账户 ID。',
          '营员：姓名、出生日期、过敏、医疗备注、支援需要、紧急联系人、照片及视频同意，以及您签署的免责声明。',
          '营会期间：出勤记录、工作人员拍摄的照片、Build-A-Star 角色和投票。',
        ],
      },
      {
        heading: '资料用途',
        body: [
          '仅用于营会运作：报名与付款、保障孩子安全、通知家庭变动，以及与该营会的家庭分享照片。',
          '我们绝不出售您的资料，也不会用于广告。',
        ],
      },
      {
        heading: '谁可以查看',
        body: [
          '营会组织者，以及负责该营会的领袖。相册只对工作人员和该营会的家庭开放。Build-A-Star 角色须经组织者批准后才会公开，只显示名字或昵称。',
          '协助我们运营网站的服务：Render（托管）、Supabase（数据库与文件存储）、Resend（电邮）和 Google（登录）。其服务器可能位于加拿大境外。',
        ],
      },
      {
        heading: '照片',
        body: ['我们只分享家长已同意拍照的孩子的照片。照片中的位置信息会被移除。相册在该营会设定的日期后关闭。'],
      },
      {
        heading: '您的选择',
        body: ['您可随时要求查看、更正或删除您或孩子的资料。请发电邮至 camp@crfsrichmond.ca。'],
      },
    ],
  },
  terms: {
    title: '使用条款',
    intro: '使用本网站即表示您同意以下条款。',
    draftNote: '测试用草稿。夏令营报名开放前，CRFS 会审阅这些条款。',
    updated: '最后更新：2026 年 12 月',
    sections: [
      {
        heading: '账户',
        body: ['账户供家长、监护人和营会工作人员使用，孩子无需登录。请妥善保管您的登录电邮；如有他人使用您的账户，请告诉我们。'],
      },
      {
        heading: '报名与付款',
        body: ['收到您的电子转账并标记为已付款后，名额即确认。报名时签署的免责声明适用于营会活动。'],
      },
      {
        heading: '照片与内容',
        body: [
          '营会照片仅供您家庭个人使用。未经其他孩子家长同意，请勿发布他们的照片。',
          'Build-A-Star 的名字和故事须友善。组织者可拒绝或移除任何角色或投票。',
        ],
      },
      {
        heading: '联系我们',
        body: ['如有疑问：camp@crfsrichmond.ca。'],
      },
    ],
  },
}

export const getLegalDictionary = (locale: Locale) => (locale === 'zh' ? zh : en)
