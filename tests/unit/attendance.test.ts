import { describe, expect, it } from 'vitest'

import { canTakeAttendance } from '@/attendance/server'
import { csvCell, toCsv } from '@/attendance/csv'
import type { Camp, User } from '@/payload-types'

const camp = { id: 1, leaders: [2, { id: 3 }] } as unknown as Camp
const user = (id: number, role: User['role']) => ({ id, role }) as User

describe('who can take roll call', () => {
  it('organizers can for every camp', () => {
    expect(canTakeAttendance(user(9, 'organizer'), camp)).toBe(true)
  })
  it('leaders only for the camps they lead', () => {
    expect(canTakeAttendance(user(2, 'leader'), camp)).toBe(true)
    expect(canTakeAttendance(user(3, 'leader'), camp)).toBe(true)
    expect(canTakeAttendance(user(4, 'leader'), camp)).toBe(false)
  })
  it('parents and signed-out visitors cannot', () => {
    expect(canTakeAttendance(user(2, 'parent'), camp)).toBe(false)
    expect(canTakeAttendance(null, camp)).toBe(false)
  })
  it('a camp with no leaders set is organizers only', () => {
    expect(canTakeAttendance(user(2, 'leader'), { id: 1 } as Camp)).toBe(false)
  })
})

describe('attendance spreadsheet', () => {
  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('Lee, Ethan')).toBe('"Lee, Ethan"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('two\nlines')).toBe('"two\nlines"')
    expect(csvCell(null)).toBe('')
    expect(csvCell(3)).toBe('3')
  })
  it('defuses text a spreadsheet would run as a formula', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(csvCell('+1 604')).toBe("'+1 604")
    expect(csvCell('-5')).toBe("'-5")
    expect(csvCell('@sum')).toBe("'@sum")
  })
  it('starts with a byte-order mark so Excel reads Chinese names', () => {
    const csv = toCsv([['名字', 'Day 1'], ['张莉莉', 'Present']])
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    expect(csv).toBe('﻿名字,Day 1\r\n张莉莉,Present\r\n')
  })
})
