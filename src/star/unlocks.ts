/**
 * Daily unlocks for each camper's star profile. Organizers list, in the CMS (Daily unlocks), which
 * items open on which day. An item on a future day is locked until then, for every child at once;
 * an item on no day is open from the start. The basic look (DEFAULT_CHOICES) can never be locked,
 * and neither can body, skin or hair: those are who the child is, not prizes.
 */
import {
  ACCESSORIES,
  DEFAULT_CHOICES,
  EFFECTS,
  EYES,
  MOUTHS,
  MOVES,
  OUTFIT_STYLES,
  PATTERNS,
  STAGES,
  type StarChoices,
} from './options'

type Words = { en: string; zh: string }
type Option = { id: string; label: Words }

/** The picks that can be prizes, keyed by their name in StarChoices. */
export const LOCKABLE_GROUPS = {
  accessory: { list: ACCESSORIES, label: { en: 'Extra', zh: '配饰' } },
  outfitStyle: { list: OUTFIT_STYLES, label: { en: 'Outfit', zh: '服装' } },
  pattern: { list: PATTERNS, label: { en: 'Pattern', zh: '图案' } },
  eyes: { list: EYES, label: { en: 'Eyes', zh: '眼睛' } },
  mouth: { list: MOUTHS, label: { en: 'Mouth', zh: '嘴巴' } },
  stage: { list: STAGES, label: { en: 'Backdrop', zh: '背景' } },
  effect: { list: EFFECTS, label: { en: 'Effect', zh: '特效' } },
  move: { list: MOVES, label: { en: 'Dance move', zh: '舞步' } },
} as const satisfies Record<string, { list: readonly Option[]; label: Words }>

export type LockableKey = keyof typeof LOCKABLE_GROUPS
const KEYS = Object.keys(LOCKABLE_GROUPS) as LockableKey[]

/** One prize, like "accessory:crown". */
export type Item = `${LockableKey}:${string}`

export type CatalogueEntry = { value: Item; key: LockableKey; id: string; label: Words; group: Words }

/** Every item that can be put on a day, in menu order. */
export const CATALOGUE: CatalogueEntry[] = KEYS.flatMap((key) => {
  const { list, label: group } = LOCKABLE_GROUPS[key]
  return (list as readonly Option[])
    .filter((o) => o.id !== DEFAULT_CHOICES[key])
    .map((o) => ({ value: `${key}:${o.id}` as Item, key, id: o.id, label: o.label, group }))
})

const BY_VALUE = new Map(CATALOGUE.map((e) => [e.value, e]))
export const catalogueEntry = (value: string) => BY_VALUE.get(value as Item)

/** Choices for the CMS's item picker, already in both languages ("Extra: Crown" / "配饰：皇冠"). */
export const CMS_OPTIONS = CATALOGUE.map((e) => ({
  value: e.value,
  label: { en: `${e.group.en}: ${e.label.en}`, zh: `${e.group.zh}：${e.label.zh}` },
}))

/** A day of unlocks as the site reads it: the camp-local date and its items. */
export type UnlockDay = { date: string; items: string[] }

/** Item → the first day it unlocks. Items on no day aren't in the map (always open). */
export function firstUnlock(days: UnlockDay[]): Map<string, string> {
  const out = new Map<string, string>()
  for (const d of days) {
    for (const item of d.items) {
      if (!BY_VALUE.has(item as Item)) continue
      const known = out.get(item)
      if (!known || d.date < known) out.set(item, d.date)
    }
  }
  return out
}

/** Items still locked on `today` (YYYY-MM-DD), with the day each one opens. */
export function lockedOn(days: UnlockDay[], today: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [item, date] of firstUnlock(days)) if (date > today) out[item] = date
  return out
}

/** The items that open on exactly this day (the ones that were not already open before). */
export function unlockedOnDay(days: UnlockDay[], date: string): CatalogueEntry[] {
  const first = firstUnlock(days)
  return CATALOGUE.filter((e) => first.get(e.value) === date)
}

/** How much of the prize list a child can use today. */
export function collection(days: UnlockDay[], today: string) {
  const locked = lockedOn(days, today)
  const prizes = CATALOGUE.filter((e) => firstUnlock(days).has(e.value))
  const open = prizes.filter((e) => !locked[e.value])
  const next = Object.values(locked).sort()[0] ?? null
  return { open, total: prizes.length, next, nextCount: next ? Object.values(locked).filter((d) => d === next).length : 0 }
}

/** The locked items a look is wearing (an empty list means it can be saved). */
export function lockedPicks(c: StarChoices, locked: Record<string, string>): string[] {
  return KEYS.map((k) => `${k}:${c[k]}`).filter((item) => locked[item])
}

/** The same look with every locked pick swapped back to the basic one (used after the dice). */
export function withoutLocked(c: StarChoices, locked: Record<string, string>): StarChoices {
  const out = { ...c }
  for (const k of KEYS) if (locked[`${k}:${c[k]}`]) out[k] = DEFAULT_CHOICES[k]
  return out
}
