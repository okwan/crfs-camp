/**
 * Everything a child can pick in Build-A-Star. Picking from cards keeps prompts safe;
 * the only free text is one short, filtered detail.
 */

type Label = { en: string; zh: string }
type Option = { id: string; label: Label }

const o = (id: string, en: string, zh: string): Option => ({ id, label: { en, zh } })

export const PERFORMER_TYPES = [
  o('dancer', 'Dancer', '舞者'),
  o('singer', 'Singer', '歌手'),
  o('actor', 'Actor', '演员'),
] as const

export const SKIN_TONES = ['#f6d7c3', '#eac09a', '#d39b6a', '#a8714a', '#7a4b2e', '#4f2f1c'] as const

export const HAIR_STYLES = [
  o('short', 'Short', '短发'),
  o('curly', 'Curly', '卷发'),
  o('long', 'Long', '长发'),
  o('bun', 'Bun', '发髻'),
  o('pigtails', 'Pigtails', '双马尾'),
  o('spiky', 'Spiky', '刺猬头'),
] as const

export const HAIR_COLOURS = ['#1f1a17', '#5a3825', '#a0632d', '#e3b55a', '#c8503d', '#7b5bd6', '#3fa9cc', '#ef7fb0'] as const

export const OUTFIT_COLOURS = ['#0f3946', '#3fa9cc', '#cc969f', '#65bc7b', '#fec96b', '#7b5bd6', '#e0563f', '#292929', '#ffffff'] as const

export const ACCESSORIES = [
  o('none', 'Nothing', '不用'),
  o('mic', 'Microphone', '麦克风'),
  o('tophat', 'Top hat', '礼帽'),
  o('crown', 'Crown', '皇冠'),
  o('headphones', 'Headphones', '耳机'),
  o('bow', 'Hair bow', '蝴蝶结'),
  o('glasses', 'Star glasses', '星星眼镜'),
] as const

export const MOVES = [
  o('spin', 'Super spin', '超级旋转'),
  o('moonwalk', 'Moonwalk', '太空步'),
  o('highnote', 'The highest note ever', '超高音'),
  o('bow', 'Grand bow', '优雅鞠躬'),
  o('jazzhands', 'Jazz hands', '爵士手'),
  o('cartwheel', 'Cartwheel', '侧手翻'),
  o('freeze', 'Freeze pose', '定格造型'),
  o('dramatic', 'Dramatic gasp', '夸张惊呼'),
] as const

export const FUN_FACTS = [
  o('pancakes', 'Loves pancakes', '超爱松饼'),
  o('turtle', 'Has a pet turtle', '养了一只乌龟'),
  o('shower', 'Sings in the shower', '洗澡时唱歌'),
  o('space', 'Wants to perform in space', '梦想去太空表演'),
  o('backwards', 'Can say the alphabet backwards', '会倒背字母表'),
  o('rain', 'Dances in the rain', '喜欢在雨中跳舞'),
  o('grandma', 'Learned their first song from grandma', '第一首歌是奶奶教的'),
  o('dragon', 'Wants to play a dragon one day', '想演一条龙'),
] as const

export type StarChoices = {
  creatorName: string
  performerType: string
  skin: number
  hairStyle: string
  hairColour: number
  outfit: number
  accent: number
  accessory: string
  move: string
  funFact: string
  detail: string
}

export const DEFAULT_CHOICES: StarChoices = {
  creatorName: '',
  performerType: 'dancer',
  skin: 1,
  hairStyle: 'curly',
  hairColour: 1,
  outfit: 1,
  accent: 4,
  accessory: 'none',
  move: 'spin',
  funFact: 'pancakes',
  detail: '',
}

const ids = (list: readonly Option[]) => list.map((x) => x.id)

const inRange = (n: unknown, len: number) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < len

/** Words we never pass along. The model is also told to ignore anything unkind or unsafe. */
const BLOCKED = /\b(kill(s|ed|ing)?|blood(y)?|guns?|knife|knives|die|dead|sexy?|naked|drugs?|beer|wine|hate|stupid|idiot|ugly|fat|damn|hell|shit\w*|fuck\w*|bitch\w*|ass)\b/i

export function cleanDetail(raw: string): string {
  const s = raw
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[\d@#<>{}[\]\\/|=_*~`$%^&]/g, '') // no numbers (phone, address), links or code
    .replace(/[-–.()+]{2,}|\(\s*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
  return BLOCKED.test(s) ? '' : s
}

export function cleanCreatorName(raw: string): string {
  // First name or nickname only: one word, letters only.
  const first = raw.trim().split(/\s+/)[0] ?? ''
  const s = first.replace(/[^\p{L}'-]/gu, '').slice(0, 16)
  return BLOCKED.test(s) ? '' : s
}

/** Checks choices from the browser; returns null if anything is out of range. */
export function validChoices(c: Partial<StarChoices>): StarChoices | null {
  if (!c || typeof c !== 'object') return null
  const creatorName = cleanCreatorName(String(c.creatorName ?? ''))
  if (!creatorName) return null
  if (!ids(PERFORMER_TYPES).includes(String(c.performerType))) return null
  if (!ids(HAIR_STYLES).includes(String(c.hairStyle))) return null
  if (!ids(ACCESSORIES).includes(String(c.accessory))) return null
  if (!ids(MOVES).includes(String(c.move))) return null
  if (!ids(FUN_FACTS).includes(String(c.funFact))) return null
  if (!inRange(c.skin, SKIN_TONES.length) || !inRange(c.hairColour, HAIR_COLOURS.length)) return null
  if (!inRange(c.outfit, OUTFIT_COLOURS.length) || !inRange(c.accent, OUTFIT_COLOURS.length)) return null
  return {
    creatorName,
    performerType: String(c.performerType),
    skin: c.skin as number,
    hairStyle: String(c.hairStyle),
    hairColour: c.hairColour as number,
    outfit: c.outfit as number,
    accent: c.accent as number,
    accessory: String(c.accessory),
    move: String(c.move),
    funFact: String(c.funFact),
    detail: cleanDetail(String(c.detail ?? '')),
  }
}

export const labelOf = (list: readonly Option[], id: string, lang: 'en' | 'zh') =>
  list.find((x) => x.id === id)?.label[lang] ?? id
