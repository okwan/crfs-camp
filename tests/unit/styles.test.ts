import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// A rule left open (a lost `}` in a merge) silently swallows every rule after it into a media
// query, so desktop loses styles nobody sees on a phone. Fail fast instead.
describe('site styles', () => {
  it('every { in styles.css is closed', () => {
    const css = readFileSync(new URL('../../src/app/(frontend)/styles.css', import.meta.url), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""')
    const open: number[] = []
    css.split('\n').forEach((line, i) => {
      for (const ch of line) {
        if (ch === '{') open.push(i + 1)
        else if (ch === '}') expect(open.pop(), `stray } near line ${i + 1}`).toBeDefined()
      }
    })
    expect(open, 'rules opened on these lines are never closed').toEqual([])
  })
})
