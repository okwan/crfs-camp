import { describe, expect, it } from 'vitest'

import { adminText, photoText, seasonText, signupText, starText, updateText } from '@/admin/text'

/** Every word (and word-making function) of the CMS screens, in both languages. */
const sets = { adminHome: (l: string) => adminText(l).home, signupText, updateText, starText, seasonText, photoText }

describe('CMS screen words', () => {
  for (const [name, make] of Object.entries(sets)) {
    it(`${name}: same words in English and Chinese, none empty`, () => {
      const en = make('en') as Record<string, unknown>
      const zh = make('zh') as Record<string, unknown>
      expect(Object.keys(zh).sort()).toEqual(Object.keys(en).sort())
      for (const dict of [en, zh]) {
        for (const [key, value] of Object.entries(dict)) {
          if (typeof value === 'function') {
            for (const args of [[1, 2027], [3, 2028], ['Ann', 'CRFS-X']] as unknown[][]) {
              const out = (value as (...a: unknown[]) => string)(...args)
              expect(typeof out, key).toBe('string')
              expect(out.length, key).toBeGreaterThan(0)
            }
          } else if (typeof value === 'string') {
            expect(value.length, key).toBeGreaterThan(0)
          } else {
            expect(Object.keys(value as object).length, key).toBeGreaterThan(0)
          }
        }
      }
    })
  }

  it('says one and many properly in English', () => {
    expect(updateText('en').reaches(1)).toContain('1 family.')
    expect(updateText('en').reaches(0)).toMatch(/Nobody/)
    expect(updateText('en').askTitle(2)).toContain('2 families')
    expect(seasonText('en').done(1, 2028)).toContain('1 camp.')
    expect(adminText('en').home.waiting(1)).toBe('sign-up waiting for an e-transfer')
    expect(updateText('zh').reaches(0)).toContain('没有')
  })
})
