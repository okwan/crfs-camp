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

export const SKIN_TONES = [
  '#f6d7c3',
  '#eac09a',
  '#d39b6a',
  '#a8714a',
  '#7a4b2e',
  '#4f2f1c',
] as const

export const BODIES = [o('girl', 'Girl', '女孩'), o('boy', 'Boy', '男孩')] as const

export const HAIR_STYLES = [
  o('short', 'Short', '短发'),
  o('curly', 'Curly', '卷发'),
  o('long', 'Long', '长发'),
  o('bun', 'Bun', '发髻'),
  o('pigtails', 'Pigtails', '双马尾'),
  o('spiky', 'Spiky', '刺猬头'),
  o('afro', 'Big & fluffy', '蓬蓬头'),
  o('ponytail', 'Ponytail', '马尾'),
  o('bob', 'Bob', '波波头'),
] as const

export const HAIR_COLOURS = [
  '#1f1a17',
  '#5a3825',
  '#a0632d',
  '#e3b55a',
  '#c8503d',
  '#7b5bd6',
  '#3fa9cc',
  '#ef7fb0',
] as const

export const OUTFIT_COLOURS = [
  '#0f3946',
  '#3fa9cc',
  '#cc969f',
  '#65bc7b',
  '#fec96b',
  '#7b5bd6',
  '#e0563f',
  '#292929',
  '#ffffff',
] as const

export const ACCESSORIES = [
  o('none', 'Nothing', '不用'),
  o('mic', 'Microphone', '麦克风'),
  o('tophat', 'Top hat', '礼帽'),
  o('crown', 'Crown', '皇冠'),
  o('headphones', 'Headphones', '耳机'),
  o('bow', 'Hair bow', '蝴蝶结'),
  o('glasses', 'Star glasses', '星星眼镜'),
  o('cap', 'Cool cap', '帅气帽子'),
  o('flower', 'Flower', '小花'),
  o('mask', 'Party mask', '派对面具'),
] as const

export const EYES = [
  o('round', 'Bright', '明亮'),
  o('sparkle', 'Sparkly', '闪闪'),
  o('happy', 'Happy', '开心'),
  o('starry', 'Star eyes', '星星眼'),
  o('wink', 'Wink', '眨眼'),
  o('sleepy', 'Dreamy', '迷糊'),
] as const

export const MOUTHS = [
  o('smile', 'Smile', '微笑'),
  o('grin', 'Big grin', '大笑'),
  o('sing', 'Singing', '唱歌'),
  o('tongue', 'Silly', '调皮'),
  o('smirk', 'Cool', '酷'),
] as const

export const OUTFIT_STYLES = [
  o('tee', 'Star tee', '星星T恤'),
  o('jacket', 'Stage jacket', '舞台外套'),
  o('hoodie', 'Hoodie', '连帽衫'),
  o('dress', 'Twirl top', '旋转上衣'),
  o('tux', 'Tuxedo', '燕尾服'),
  o('sequin', 'Sequins', '亮片装'),
] as const

export const PATTERNS = [
  o('plain', 'Plain', '纯色'),
  o('stars', 'Stars', '星星'),
  o('stripes', 'Stripes', '条纹'),
  o('dots', 'Dots', '圆点'),
] as const

/** Backdrops. "auto" picks one to suit the kind of performer. */
export const STAGES = [
  o('auto', 'Classic', '经典'),
  o('sunset', 'Sunset', '夕阳'),
  o('ocean', 'Ocean', '海洋'),
  o('candy', 'Candy', '糖果'),
  o('galaxy', 'Galaxy', '星河'),
  o('forest', 'Forest', '森林'),
  o('gold', 'Gold', '金色'),
] as const

/** Floating things around the star. "auto" suits the kind of performer. */
export const EFFECTS = [
  o('auto', 'Classic', '经典'),
  o('notes', 'Music notes', '音符'),
  o('hearts', 'Hearts', '爱心'),
  o('confetti', 'Confetti', '彩纸'),
  o('bubbles', 'Bubbles', '泡泡'),
] as const

/** The three sliders: 0 to SLIDER_MAX. */
export const SLIDER_MAX = 4

export const MOVES = [
  o('spin', 'Super spin', '超级旋转'),
  o('moonwalk', 'Moonwalk', '太空步'),
  o('highnote', 'The highest note ever', '超高音'),
  o('bow', 'Grand bow', '优雅鞠躬'),
  o('jazzhands', 'Jazz hands', '爵士手'),
  o('cartwheel', 'Cartwheel', '侧手翻'),
  o('freeze', 'Freeze pose', '定格造型'),
  o('dramatic', 'Dramatic gasp', '夸张惊呼'),
  o('pointstep', 'K-pop point & step', 'K-pop 指点踏步'),
  o('bodywave', 'K-pop body wave', 'K-pop 身体波浪'),
  o('fingerheart', 'K-pop finger heart', 'K-pop 比心'),
  o('ponyride', 'K-pop pony ride', 'K-pop 骑马舞'),
  o('floss', 'The floss', '牙线舞'),
  o('robot', 'Robot', '机器人舞'),
  o('armwave', 'Arm wave', '手臂波浪'),
  o('runningman', 'Running man', '奔跑舞步'),
  o('twist', 'The twist', '扭扭舞'),
  o('disco', 'Disco point', '迪斯科指天'),
  o('starjump', 'Star jumps', '星星跳'),
  o('airguitar', 'Air guitar', '空气吉他'),
  o('chicken', 'Funky chicken', '小鸡舞'),
  o('stompclap', 'Stomp and clap', '跺脚拍手'),
  o('sprinkler', 'Sprinkler', '洒水器舞'),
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
  body: string
  hairColour: number
  outfit: number
  accent: number
  accessory: string
  move: string
  funFact: string
  detail: string
  eyes: string
  mouth: string
  outfitStyle: string
  pattern: string
  stage: string
  effect: string
  eyeSize: number
  blush: number
  glow: number
}

export const DEFAULT_CHOICES: StarChoices = {
  creatorName: '',
  performerType: 'dancer',
  skin: 1,
  hairStyle: 'curly',
  body: 'girl',
  hairColour: 1,
  outfit: 1,
  accent: 4,
  accessory: 'none',
  move: 'spin',
  funFact: 'pancakes',
  detail: '',
  eyes: 'round',
  mouth: 'smile',
  outfitStyle: 'tee',
  pattern: 'plain',
  stage: 'auto',
  effect: 'auto',
  eyeSize: 2,
  blush: 2,
  glow: 2,
}

const ids = (list: readonly Option[]) => list.map((x) => x.id)

const inRange = (n: unknown, len: number) =>
  Number.isInteger(n) && (n as number) >= 0 && (n as number) < len

/** Words we never pass along. The model is also told to ignore anything unkind or unsafe. */
const BLOCKED =
  /\b(kill(s|ed|ing)?|blood(y)?|guns?|knife|knives|die|dead|sexy?|naked|drugs?|beer|wine|hate|stupid|idiot|ugly|fat|damn|hell|shit\w*|fuck\w*|bitch\w*|ass)\b/i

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
  if (!inRange(c.skin, SKIN_TONES.length) || !inRange(c.hairColour, HAIR_COLOURS.length))
    return null
  if (!inRange(c.outfit, OUTFIT_COLOURS.length) || !inRange(c.accent, OUTFIT_COLOURS.length))
    return null
  // Newer picks: missing means the default (older stars), anything else must be on the list.
  const pick = (list: readonly Option[], v: unknown, d: string) =>
    v == null ? d : ids(list).includes(String(v)) ? String(v) : null
  const slider = (v: unknown, d: number) =>
    v == null ? d : inRange(v, SLIDER_MAX + 1) ? (v as number) : null
  const extra = {
    body: pick(BODIES, c.body, DEFAULT_CHOICES.body),
    eyes: pick(EYES, c.eyes, DEFAULT_CHOICES.eyes),
    mouth: pick(MOUTHS, c.mouth, DEFAULT_CHOICES.mouth),
    outfitStyle: pick(OUTFIT_STYLES, c.outfitStyle, DEFAULT_CHOICES.outfitStyle),
    pattern: pick(PATTERNS, c.pattern, DEFAULT_CHOICES.pattern),
    stage: pick(STAGES, c.stage, DEFAULT_CHOICES.stage),
    effect: pick(EFFECTS, c.effect, DEFAULT_CHOICES.effect),
    eyeSize: slider(c.eyeSize, DEFAULT_CHOICES.eyeSize),
    blush: slider(c.blush, DEFAULT_CHOICES.blush),
    glow: slider(c.glow, DEFAULT_CHOICES.glow),
  }
  if (Object.values(extra).some((v) => v === null)) return null
  return {
    ...(extra as Pick<StarChoices, keyof typeof extra>),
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

/** A random look, for the dice button. Keeps the name, move and fun fact. */
export function randomLook(c: StarChoices, rnd: () => number = Math.random): StarChoices {
  const any = <T>(list: readonly T[]) => list[Math.floor(rnd() * list.length)]
  const idx = (n: number) => Math.floor(rnd() * n)
  return {
    ...c,
    performerType: any(PERFORMER_TYPES).id,
    skin: idx(SKIN_TONES.length),
    hairStyle: any(HAIR_STYLES).id,
    body: any(BODIES).id,
    hairColour: idx(HAIR_COLOURS.length),
    outfit: idx(OUTFIT_COLOURS.length),
    accent: idx(OUTFIT_COLOURS.length),
    accessory: any(ACCESSORIES).id,
    eyes: any(EYES).id,
    mouth: any(MOUTHS).id,
    outfitStyle: any(OUTFIT_STYLES).id,
    pattern: any(PATTERNS).id,
    stage: any(STAGES).id,
    effect: any(EFFECTS).id,
    eyeSize: idx(SLIDER_MAX + 1),
    blush: idx(SLIDER_MAX + 1),
    glow: idx(SLIDER_MAX + 1),
  }
}
