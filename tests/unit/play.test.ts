import { describe, expect, it } from 'vitest'

import { DANCES, JUMP, REST, stride, type Pose } from '@/components/three/dances'
import { MOVES } from '@/star/options'
import { allFound, HIGH, jump, nearest, newWorld, nextRound, onStage, PER_ROUND, prizesFor, speedOf, STAGE, step } from '@/star/play/world'

const DT = 1 / 60
const run = (w: ReturnType<typeof newWorld>, secs: number, steer = { x: 0, z: 0 }) => {
  const got = []
  for (let i = 0; i < secs / DT; i++) got.push(...step(w, steer, DT))
  return got
}

describe('play mode', () => {
  it('walks where the stick points, faces that way, and stops when let go', () => {
    const w = newWorld()
    run(w, 0.5, { x: 1, z: 0 })
    expect(w.x).toBeGreaterThan(0.8)
    expect(w.face).toBeCloseTo(Math.PI / 2)
    expect(speedOf(w)).toBeGreaterThan(0.9)
    run(w, 1)
    expect(speedOf(w)).toBeLessThan(0.01)
  })

  it('goes no faster on a diagonal, and never leaves the stage', () => {
    const w = newWorld()
    run(w, 5, { x: 1, z: 1 })
    expect(speedOf(w)).toBeLessThanOrEqual(1)
    expect(Math.hypot(w.x / STAGE.x, w.z / STAGE.z)).toBeLessThanOrEqual(1.0001)
  })

  it('walks to a tapped spot and waits there; the stick takes over', () => {
    const w = newWorld()
    w.goal = onStage(-1.5, 1)
    run(w, 3)
    expect(w.goal).toBeNull()
    expect(Math.hypot(w.x + 1.5, w.z - 1)).toBeLessThan(0.2)
    w.goal = onStage(99, 0)
    expect(w.goal.x).toBeCloseTo(STAGE.x)
    step(w, { x: 0, z: 1 }, DT)
    expect(w.goal).toBeNull()
  })

  it('needs a jump for the high stars, and jumps only from the floor', () => {
    const w = newWorld()
    w.prizes = [{ x: 0, z: 0, y: HIGH, got: false }]
    expect(run(w, 0.5)).toEqual([])
    expect(jump(w)).toBe(true)
    expect(jump(w)).toBe(false)
    expect(run(w, 1)).toHaveLength(1)
    expect(w.y).toBe(0)
  })

  it('every star of many rounds can be reached', () => {
    const w = newWorld()
    for (let round = 0; round < 12; round++) {
      expect(w.prizes).toHaveLength(PER_ROUND)
      for (let p = nearest(w); p; p = nearest(w)) {
        w.goal = onStage(p.x, p.z)
        run(w, 4)
        if (!p.got) jump(w)
        run(w, 1)
        expect(p.got).toBe(true)
      }
      expect(allFound(w)).toBe(true)
      nextRound(w)
    }
    expect(prizesFor(1)).not.toEqual(prizesFor(0))
  })
})

describe('dances', () => {
  it('every move has its own dance, and no dance is left over', () => {
    expect(Object.keys(DANCES).sort()).toEqual(MOVES.map((m) => m.id).sort())
  })

  // The star's head is big: past this the hands go into it.
  const check = (pose: Pose) => {
    for (const [name, v] of Object.entries({ ...REST, ...pose }))
      for (const n of [v].flat()) expect(Number.isFinite(n), name).toBe(true)
    expect(pose.lSh?.[2] ?? 0).toBeLessThanOrEqual(2.06)
    expect(pose.rSh?.[2] ?? 0).toBeGreaterThanOrEqual(-2.06)
  }
  it.each(MOVES.map((m) => m.id))('%s keeps the hands clear of the head', (id) => {
    const { length, pose } = DANCES[id]
    for (let i = 0; i <= 60; i++) for (const mic of [false, true]) check(pose(i / 60, (i / 60) * length, mic))
  })

  it('walks and jumps in the same limits', () => {
    for (let i = 0; i < 20; i++) check(stride(i / 3, 1, i % 2 === 0))
    check(JUMP)
  })
})
