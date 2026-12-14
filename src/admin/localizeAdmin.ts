import type { CollectionConfig, Field, GlobalConfig } from 'payload'
import { formatLabels, toWords } from 'payload/shared'

import { EN_FIX, ZH } from './zh'

type Words = { en: string; zh: string }

/** Words not yet in the Chinese list, gathered while the config is built (for the test). */
export const missing = new Set<string>()

/** English text → { en, zh }. Objects (already in both languages) and functions are left alone. */
export function both(text: unknown): unknown {
  if (typeof text !== 'string') return text
  const en = EN_FIX[text] ?? text
  const zh = ZH[en]
  if (!zh) {
    missing.add(en)
    return en
  }
  return { en, zh } satisfies Words
}

function fields(list: Field[]): Field[] {
  return list.map((field) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const f = { ...field } as Record<string, any>
    if (f.type !== 'row' && f.type !== 'ui' && f.type !== 'tabs' && f.type !== 'collapsible' && !f.hidden && !f.admin?.hidden) {
      if (f.label === undefined && 'name' in f && f.name) f.label = both(toWords(f.name))
      else if (f.label !== false) f.label = both(f.label)
    }
    if (f.admin?.description) f.admin = { ...f.admin, description: both(f.admin.description) }
    if (Array.isArray(f.options)) f.options = f.options.map((o: { label?: unknown } | string) => (typeof o === 'object' ? { ...o, label: both(o.label) } : o))
    if (f.labels) f.labels = { singular: both(f.labels.singular), plural: both(f.labels.plural) }
    if (Array.isArray(f.fields)) f.fields = fields(f.fields)
    if (Array.isArray(f.tabs)) f.tabs = f.tabs.map((t: { fields: Field[] }) => ({ ...t, fields: fields(t.fields) }))
    return f as Field
  })
}

/** A collection with every label and help line in English and Chinese. */
export const localizeCollection = (c: CollectionConfig): CollectionConfig => {
  const auto = formatLabels(c.slug)
  const singular = c.labels?.singular ?? auto.singular
  const plural = c.labels?.plural ?? auto.plural
  return {
    ...c,
    labels: { singular: both(singular) as never, plural: both(plural) as never },
    admin: c.admin?.description ? { ...c.admin, description: both(c.admin.description) as never } : c.admin,
    fields: fields(c.fields),
  }
}

/** A global with every label and help line in English and Chinese. */
export const localizeGlobal = (g: GlobalConfig): GlobalConfig => ({
  ...g,
  label: both(g.label ?? toWords(g.slug)) as never,
  fields: fields(g.fields),
})
