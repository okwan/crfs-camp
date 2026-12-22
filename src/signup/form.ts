// The family sign-up form's answers, read the same way in the browser (for the running total and
// the names in the waiver) and on the server (to check and save them). Pure code, no server imports.

/** The most children one form takes. */
export const MAX_KIDS = 10

const KID_TEXT = ['firstName', 'lastName', 'dateOfBirth', 'allergies', 'medical', 'supportNeeds', 'photos', 'video'] as const
const FAMILY_TEXT = [
  'guardianName',
  'guardianPhone',
  'emergencyName',
  'emergencyRelationship',
  'emergencyPhone',
  'waiverAgree',
  'waiverName',
] as const

export type KidAnswers = Record<(typeof KID_TEXT)[number], string> & {
  /** Starts the child's field names: 's12' is saved child 12, 'n1' a child typed into this form. */
  key: string
  /** The saved child's id, or null for a new child. */
  savedId: number | null
  campIds: number[]
}
export type SignupAnswers = Record<(typeof FAMILY_TEXT)[number], string> & { kids: KidAnswers[] }

export const fieldName = (key: string, field: string) => `${key}-${field}`

/** Reads the form. Each child on it sends a 'kid' value with its key; everything else about them is named after the key. */
export function readSignupForm(data: FormData): SignupAnswers {
  const text = (name: string) => String(data.get(name) ?? '').trim().slice(0, 2000)
  const keys = [...new Set(data.getAll('kid').map(String))].filter((k) => /^[sn]\d{1,9}$/.test(k))
  const kids = keys.map((key) => ({
    key,
    savedId: key[0] === 's' ? Number(key.slice(1)) : null,
    campIds: [...new Set(data.getAll(fieldName(key, 'camps')).map(Number))].filter((n) => Number.isInteger(n) && n > 0),
    ...(Object.fromEntries(KID_TEXT.map((f) => [f, text(fieldName(key, f))])) as Record<(typeof KID_TEXT)[number], string>),
  }))
  return {
    ...(Object.fromEntries(FAMILY_TEXT.map((f) => [f, text(f)])) as Record<(typeof FAMILY_TEXT)[number], string>),
    kids,
  }
}

/** Adds up fees in dollars. Null when any of them isn't set yet, so nobody is told to send too little. */
export function totalFee(fees: (number | null | undefined)[]): number | null {
  let cents = 0
  for (const f of fees) {
    if (f == null) return null
    cents += Math.round(f * 100)
  }
  return cents / 100
}

/** Dollars, with cents only when there are some: $600, $62.50. */
export const money = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`

/** 'Mia and Leo', '小美和小乐'. */
export const listNames = (names: string[], locale: string) =>
  new Intl.ListFormat(locale === 'zh' ? 'zh-CN' : 'en-CA', { type: 'conjunction' }).format(names)
