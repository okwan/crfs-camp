import type { Locale } from './config'

const en = {
  nav: 'Photos',
  title: 'Camp photos',
  intro: 'Photos from camp, shared only with families in the same camp. Please don’t post other children’s photos online.',
  noAlbums: 'Photos show up here once your child’s camp begins.',
  album: '{n} photos',
  empty: 'No photos yet. Leaders add them during camp.',
  backToAlbums: 'All albums',
  download: 'Download',
  close: 'Close',
  previous: 'Previous',
  next: 'Next',
  photoOf: 'Photo {i} of {n}',
  upload: 'Add photos',
  uploadIntro: 'Choose photos from your phone. They’re resized and location data is removed before upload.',
  noConsent: 'Don’t include these campers: no photo consent.',
  allConsent: 'Every camper here has photo consent.',
  consent: 'Everyone in these photos has photo consent',
  caption: 'Caption (optional)',
  choose: 'Choose photos',
  uploading: 'Uploading {done} of {n}…',
  uploaded: '{n} uploaded.',
  failed: '{n} couldn’t upload. Try those again.',
  needConsent: 'Tick the consent box first.',
  hide: 'Hide from families',
  hidden: 'Hidden',
  staffOnly: 'Only staff see hidden photos.',
}

const zh: typeof en = {
  nav: '照片',
  title: '营会照片',
  intro: '营会照片只与同一营会的家庭分享。请勿将其他孩子的照片发布到网上。',
  noAlbums: '营会开始后，照片会显示在这里。',
  album: '{n} 张照片',
  empty: '暂无照片。领袖会在营会期间上传。',
  backToAlbums: '所有相册',
  download: '下载',
  close: '关闭',
  previous: '上一张',
  next: '下一张',
  photoOf: '第 {i} 张，共 {n} 张',
  upload: '添加照片',
  uploadIntro: '从手机中选择照片。上传前会自动缩小并删除位置信息。',
  noConsent: '请勿拍入以下营员（未同意拍照）：',
  allConsent: '本营会所有营员均已同意拍照。',
  consent: '这些照片中的每个人都已同意拍照',
  caption: '说明（可选）',
  choose: '选择照片',
  uploading: '正在上传 {done}/{n}…',
  uploaded: '已上传 {n} 张。',
  failed: '{n} 张上传失败，请重试。',
  needConsent: '请先勾选同意框。',
  hide: '对家庭隐藏',
  hidden: '已隐藏',
  staffOnly: '只有工作人员能看到已隐藏的照片。',
}

export type PhotosDictionary = typeof en

const dictionaries: Record<Locale, PhotosDictionary> = { en, zh }

export const getPhotosDictionary = (locale: Locale) => dictionaries[locale]
