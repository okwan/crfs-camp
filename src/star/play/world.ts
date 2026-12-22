/**
 * The rules of play mode: walking the star around a stage, jumping, and collecting the floating
 * stars. No drawing here (see components/three/playScene.ts), so it can be tested on its own. There is no timer and
 * no way to lose. Distances are in the 3D scene's units (a star is about 2 tall); x is across the
 * stage and z is towards the audience.
 */

/** The stage is an oval; these are how far the star can walk from its middle. */
export const STAGE = { x: 3.6, z: 3.4 }
export const PER_ROUND = 8
const RUN = 3.1
const GRAVITY = 13
const JUMP_SPEED = 5
/** How close the star has to be, across the floor, to collect something. */
const REACH = 0.62
/** From its feet, how high a star can touch. High ones need a jump. */
const TALL = 1.95
const LOW = 0.95
export const HIGH = 2.5

export type Prize = { x: number; z: number; y: number; got: boolean }
/** Where the child is steering: -1 to 1 each way, z towards the audience. */
export type Steer = { x: number; z: number }

export type World = {
  x: number
  z: number
  /** Height off the floor. */
  y: number
  vx: number
  vz: number
  vy: number
  /** Which way the star faces, in radians; 0 is the audience. */
  face: number
  /** A spot that was tapped, being walked to. */
  goal: { x: number; z: number } | null
  prizes: Prize[]
  round: number
}

/** Keeps a spot on the stage. */
export function onStage(x: number, z: number) {
  const far = Math.hypot(x / STAGE.x, z / STAGE.z)
  return far > 1 ? { x: x / far, z: z / far } : { x, z }
}

/** The floating stars for a round, spread over the whole stage and turned a little each round. */
export function prizesFor(round: number): Prize[] {
  return Array.from({ length: PER_ROUND }, (_, i) => {
    const a = 0.4 + i * 2.4 + round * 1.1
    const far = 0.38 + 0.54 * Math.sqrt(i / (PER_ROUND - 1))
    return {
      x: Math.sin(a) * far * STAGE.x,
      z: Math.cos(a) * far * STAGE.z,
      y: i % 3 === 2 ? HIGH : LOW,
      got: false,
    }
  })
}

export const newWorld = (): World => ({
  x: 0,
  z: 0,
  y: 0,
  vx: 0,
  vz: 0,
  vy: 0,
  face: 0,
  goal: null,
  prizes: prizesFor(0),
  round: 0,
})

/** How fast the star is going, from 0 to 1. */
export const speedOf = (w: World) => Math.min(1, Math.hypot(w.vx, w.vz) / RUN)

export function jump(w: World) {
  if (w.y > 0) return false
  w.vy = JUMP_SPEED
  w.y = 0.001
  return true
}

/** The nearest star still to collect. */
export function nearest(w: World): Prize | null {
  let best: Prize | null = null
  let far = Infinity
  for (const p of w.prizes) {
    const d = Math.hypot(p.x - w.x, p.z - w.z)
    if (!p.got && d < far) [best, far] = [p, d]
  }
  return best
}

/** Moves the world on by `dt` seconds. Returns the stars collected just now. */
export function step(w: World, steer: Steer, dt: number): Prize[] {
  let { x, z } = steer
  let push = Math.hypot(x, z)
  if (push > 0.08) w.goal = null // the stick or the keys take over from a tap
  else {
    x = z = push = 0
    if (w.goal) {
      const [dx, dz] = [w.goal.x - w.x, w.goal.z - w.z]
      const left = Math.hypot(dx, dz)
      if (left < 0.12) w.goal = null
      else {
        // Slow down over the last little way.
        push = Math.min(1, left / 0.6)
        x = (dx / left) * push
        z = (dz / left) * push
      }
    }
  }
  if (push > 1) {
    x /= push
    z /= push
  }

  const quick = 1 - Math.exp(-dt * 10)
  w.vx += (x * RUN - w.vx) * quick
  w.vz += (z * RUN - w.vz) * quick
  const at = onStage(w.x + w.vx * dt, w.z + w.vz * dt)
  w.x = at.x
  w.z = at.z
  if (push > 0) w.face = Math.atan2(x, z)

  if (w.y > 0) {
    w.vy -= GRAVITY * dt
    w.y += w.vy * dt
    if (w.y <= 0) w.y = w.vy = 0
  }

  const got = w.prizes.filter(
    (p) => !p.got && p.y < w.y + TALL && Math.hypot(p.x - w.x, p.z - w.z) < REACH,
  )
  for (const p of got) p.got = true
  return got
}

export const allFound = (w: World) => w.prizes.every((p) => p.got)

export function nextRound(w: World) {
  w.round += 1
  w.prizes = prizesFor(w.round)
}
