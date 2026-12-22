import type { JointName } from './character'

/**
 * Poses and dances for the 3D star. A pose sets joint angles (x, y, z in radians)
 * plus how the whole body moves: lift (up), drop (bend the knees), side, slide
 * (forwards/back) and turn. Anything a pose leaves out goes back to rest.
 *
 * Rotation guide: a shoulder's x below 0 swings the arm forwards; z lifts it out
 * to the side (positive for the left arm, negative for the right). Elbows bend
 * with x below 0, knees with x above 0, and the spine bows forwards with x above 0.
 */

type V3 = [number, number, number]
export type Pose = Partial<Record<JointName, V3>> & {
  lift?: number
  drop?: number
  side?: number
  slide?: number
  turn?: number
}

export const REST: Record<JointName, V3> = {
  center: [0, 0, 0],
  hips: [0, 0, 0],
  spine: [0, 0, 0],
  head: [0, 0, 0],
  lSh: [0, 0, 0.34],
  rSh: [0, 0, -0.34],
  lEl: [-0.2, 0, 0],
  rEl: [-0.2, 0, 0],
  lHand: [0, 0, 0],
  rHand: [0, 0, 0],
  lHip: [0, 0, 0.045],
  rHip: [0, 0, -0.045],
  lKn: [0, 0, 0],
  rKn: [0, 0, 0],
}

const S = Math.sin
const PI = Math.PI
/** An arm raised as high as it goes with the hand still clear of the star's big head. */
const UP = 2.05
/** 0 → 1 → 0 over p from a to b (holding at 1 in between, with soft edges). */
function hold(p: number, a: number, b: number, edge = 0.12) {
  if (p < a || p > b) return 0
  const up = Math.min(1, (p - a) / edge)
  const down = Math.min(1, (b - p) / edge)
  const k = Math.min(up, down)
  return k * k * (3 - 2 * k)
}
const ease = (p: number) => p * p * (3 - 2 * p)
const mix = (a: V3, b: V3, k: number): V3 => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
]

/** Hand up by the mouth, holding the mic. */
export const MIC_ARM: Pose = { rSh: [-0.95, 0, 0.1], rEl: [-1.15, 0, 0], rHand: [-0.45, 0, 0.3] }

export function idle(t: number, type: string, hasMic: boolean): Pose {
  const breathe = S(t * 2)
  const pose: Pose = {
    spine: [breathe * 0.015, 0, 0],
    head: [0, S(t * 0.7) * 0.12, S(t * 1.1) * 0.05],
  }
  if (type === 'dancer') {
    const b = S(t * 3.2)
    Object.assign(pose, {
      lift: Math.abs(b) * 0.035,
      hips: [0, 0, b * 0.05],
      spine: [0, 0, -b * 0.04],
      lSh: [b * 0.25, 0, 0.38],
      rSh: [-b * 0.25, 0, -0.38],
      lEl: [-0.6, 0, 0],
      rEl: [-0.6, 0, 0],
      head: [0, 0, b * 0.07],
    })
  } else if (type === 'actor') {
    Object.assign(pose, {
      center: [0, 0, S(t) * 0.03],
      rSh: [-0.5 + S(t * 1.3) * 0.2, 0, -0.35],
      rEl: [-0.9, 0, 0],
      lSh: [0, 0, 0.55],
      lEl: [-1.2, 0.6, 0],
    })
  } else {
    Object.assign(pose, { center: [0, 0, S(t * 1.2) * 0.035], lSh: [-0.1, 0, 0.3] })
  }
  if (hasMic) Object.assign(pose, MIC_ARM)
  return pose
}

type Dance = {
  length: number
  pose: (p: number, t: number, hasMic: boolean) => Pose
  heartAt?: number
  wink?: [number, number]
}

export const DANCES: Record<string, Dance> = {
  // Two turns with arms out, then a V.
  spin: {
    length: 1.9,
    pose: (p) => {
      const q = ease(Math.min(1, p / 0.75))
      const v = hold(p, 0.7, 1.05, 0.1)
      return {
        turn: q * PI * 4,
        lift: S(Math.min(1, p / 0.75) * PI) * 0.15,
        lSh: mix([0, 0, 1.3], [0, 0, UP], v),
        rSh: mix([0, 0, -1.3], [0, 0, -UP], v),
        lEl: [0, 0, 0],
        rEl: [0, 0, 0],
        rHip: [0, 0, -0.1],
        rKn: [0.5 * (1 - v), 0, 0],
        head: [-0.15 * v, 0, 0],
      }
    },
  },
  // Glide backwards with heel pops, then slide home.
  moonwalk: {
    length: 3,
    pose: (p) => {
      const ph = p * PI * 8
      const step = hold(p, 0, 0.85, 0.08)
      const l = Math.max(0, S(ph)) * step
      const r = Math.max(0, -S(ph)) * step
      return {
        slide: -S(Math.min(1, p / 0.85) * PI * 0.5) * 0.7 * (1 - hold(p, 0.85, 1.2, 0.15)),
        lHip: [-0.25 * l, 0, 0],
        lKn: [0.8 * l, 0, 0],
        rHip: [-0.25 * r, 0, 0],
        rKn: [0.8 * r, 0, 0],
        center: [-0.06, 0, 0],
        lSh: [S(ph) * 0.35, 0, 0.18],
        rSh: [-S(ph) * 0.35, 0, -0.18],
        head: [0.1, 0, 0],
        rHand: [0, 0, 0],
      }
    },
  },
  // Up on tiptoe, arm reaching for the sky, a big wobbly note.
  highnote: {
    length: 2.6,
    pose: (p, t, hasMic) => {
      const k = hold(p, 0.05, 0.92, 0.15)
      const vib = S(t * 34) * 0.025 * k
      const reach: Pose = hasMic
        ? { ...MIC_ARM, lSh: mix(REST.lSh, [0, 0, UP], k), lEl: [0, 0, 0] }
        : {
            rSh: mix(REST.rSh, [0, 0, -UP], k),
            rEl: [0, 0, 0],
            lSh: mix(REST.lSh, [-1.0, 0, -0.35], k),
            lEl: mix(REST.lEl, [-1.7, 0, 0], k),
          }
      return {
        ...reach,
        lift: 0.1 * k,
        head: [-0.4 * k, 0, vib],
        spine: [-0.12 * k, 0, vib],
        lKn: [0.05, 0, 0],
      }
    },
  },
  // A sweeping, grand bow.
  bow: {
    length: 2.4,
    pose: (p) => {
      const sweep = ease(Math.min(1, p / 0.3))
      const k = hold(p, 0.2, 0.85, 0.15)
      return {
        rSh: mix([0, 0, -1.5], [-1.1, 0, 0.7], sweep * (1 - hold(p, 0.85, 1.2, 0.15))),
        rEl: [-0.5, 0, 0],
        lSh: [0.7 * k, 0, 0.3],
        lEl: [-0.4, 0, 0],
        spine: [0.75 * k, 0, 0],
        head: [0.3 * k, 0, 0],
        rHip: [-0.15 * k, 0, 0],
        drop: 0.03 * k,
      }
    },
  },
  // Arms up and out, hands shaking, knees bouncing.
  jazzhands: {
    length: 2.2,
    pose: (p, t) => {
      const k = hold(p, 0, 1, 0.12)
      const bounce = Math.abs(S(t * 7)) * k
      const shake = S(t * 40) * 0.7 * k
      return {
        lSh: mix(REST.lSh, [-0.35, 0, 1.9], k),
        rSh: mix(REST.rSh, [-0.35, 0, -1.9], k),
        lEl: [-0.5, 0, 0],
        rEl: [-0.5, 0, 0],
        lHand: [0, shake, 0],
        rHand: [0, -shake, 0],
        lHip: [-0.25 * bounce, 0, 0.1 * k],
        rHip: [-0.25 * bounce, 0, -0.1 * k],
        lKn: [0.5 * bounce, 0, 0],
        rKn: [0.5 * bounce, 0, 0],
        drop: 0.08 * bounce,
        head: [0, 0, S(t * 7) * 0.08 * k],
      }
    },
  },
  // Over the top sideways, arms and legs like a star.
  cartwheel: {
    length: 2,
    pose: (p) => {
      const q = ease(Math.min(1, p / 0.8))
      const k = hold(p, 0, 0.95, 0.1)
      return {
        center: [0, 0, -q * PI * 2],
        side: (q - 0.5) * 1.1 * k,
        lift: S(q * PI) * 0.75,
        lSh: mix(REST.lSh, [0, 0, UP], k),
        rSh: mix(REST.rSh, [0, 0, -UP], k),
        lEl: [0, 0, 0],
        rEl: [0, 0, 0],
        lHip: [0, 0, 0.55 * k],
        rHip: [0, 0, -0.55 * k],
      }
    },
  },
  // A shimmy, then FREEZE in a pose.
  freeze: {
    length: 2.8,
    pose: (p, t) => {
      const shimmy = hold(p, 0, 0.38, 0.06)
      const k = hold(p, 0.38, 0.96, 0.03)
      const w = S(t * 22) * shimmy
      return {
        hips: [0, 0, w * 0.08],
        spine: [0, w * 0.15, 0],
        lSh: mix([0, 0, 0.6 + w * 0.3], [0, 0, 0.6], k),
        rSh: mix([0, 0, -0.6 - w * 0.3], [0, 0, -UP], k),
        lEl: mix([-0.6, 0, 0], [-1.6, 0.8, 0], k),
        rEl: mix([-0.6, 0, 0], [0, 0, 0], k),
        lHip: [0, 0, 0.4 * k],
        lKn: [0.1 * k, 0, 0],
        center: [0, 0, -0.08 * k],
        head: [0, 0, 0.25 * k],
      }
    },
  },
  // Gasp! Hand up by the forehead, leaning back.
  dramatic: {
    length: 2.6,
    pose: (p, t) => {
      const k = hold(p, 0.08, 0.9, 0.1)
      return {
        center: [-0.22 * k, 0, 0.05 * k],
        side: -0.12 * k,
        rSh: mix(REST.rSh, [-0.2, 0, -1.95], k),
        rEl: mix(REST.rEl, [-1.25, 0, 0], k),
        lSh: mix(REST.lSh, [-0.2, 0, 1.5], k),
        lEl: [-0.15, 0, 0],
        head: [-0.35 * k, 0, S(t * 3) * 0.05 * k],
        rHip: [-0.3 * k, 0, 0],
        rKn: [0.4 * k, 0, 0],
      }
    },
  },
  // K-pop: step side to side, pointing up on the beat.
  pointstep: {
    length: 3.2,
    pose: (p) => {
      const k = hold(p, 0, 1, 0.08)
      const beat = p * 8
      const b = Math.floor(beat)
      const f = beat - b
      const pop = Math.sin(Math.min(1, f * 2.5) * PI * 0.5)
      const right = b % 2 === 0
      const dir = right ? -1 : 1
      const point: V3 = [-0.35, 0, dir * UP]
      const onHip: V3 = [0, 0, -dir * 0.55]
      return {
        side: dir * 0.14 * pop * k,
        lift: Math.abs(S(beat * PI)) * 0.04 * k,
        hips: [0, 0, dir * 0.07 * k],
        rSh: mix(REST.rSh, right ? point : onHip, k),
        lSh: mix(REST.lSh, right ? onHip : point, k),
        rEl: right ? [0, 0, 0] : [-1.5, -0.6, 0],
        lEl: right ? [-1.5, 0.6, 0] : [0, 0, 0],
        lHip: [0, 0, right ? 0 : 0.25 * pop * k],
        rHip: [0, 0, right ? -0.25 * pop * k : 0],
        head: [0.12 * pop * k, dir * 0.2 * k, 0],
      }
    },
  },
  // K-pop: a smooth wave rolling down from head to knees.
  bodywave: {
    length: 3,
    pose: (p) => {
      const k = hold(p, 0, 1, 0.1)
      const w = (lag: number) => S(p * PI * 6 - lag) * k
      return {
        head: [0.3 * w(0), 0, 0],
        spine: [0.25 * w(0.9), 0, 0],
        hips: [-0.25 * w(1.8), 0, 0],
        lHip: [-0.3 * Math.max(0, w(2.6)), 0, 0],
        rHip: [-0.3 * Math.max(0, w(2.6)), 0, 0],
        lKn: [0.55 * Math.max(0, w(2.6)), 0, 0],
        rKn: [0.55 * Math.max(0, w(2.6)), 0, 0],
        drop: 0.1 * Math.max(0, w(2.6)),
        slide: 0.04 * w(1.8),
        lSh: mix(REST.lSh, [-0.6 + 0.3 * w(0.5), 0, 0.7], k),
        rSh: mix(REST.rSh, [-0.6 + 0.3 * w(0.5), 0, -0.7], k),
        lEl: [-0.7 - 0.3 * w(1.2), 0, 0],
        rEl: [-0.7 - 0.3 * w(1.2), 0, 0],
      }
    },
  },
  // K-pop: bounce, bounce, then a finger heart and a wink.
  fingerheart: {
    length: 3,
    heartAt: 0.45,
    wink: [0.45, 0.95],
    pose: (p, t) => {
      const bounce = hold(p, 0, 0.45, 0.06)
      const k = hold(p, 0.42, 0.97, 0.06)
      const b = S(t * 9) * bounce
      return {
        side: b * 0.08,
        lift: Math.abs(b) * 0.06,
        hips: [0, 0, b * 0.08],
        lSh: mix([0, 0, 0.5 + b * 0.3], [0, 0, 0.55], k),
        lEl: mix([-0.8, 0, 0], [-1.6, 0.8, 0], k),
        rSh: mix([0, 0, -0.5 + b * 0.3], [-1.2, 0, -0.45], k),
        rEl: mix([-0.8, 0, 0], [-0.95, 0, 0], k),
        rHand: [0, 0, 0.6 * k],
        head: [0.05 * k, 0, -0.28 * k],
        center: [0, 0, 0.05 * k],
        lHip: [0, 0, 0.12 * k],
      }
    },
  },
}

/** The dance for a move. Unknown moves get a spin. */
export const danceFor = (move: string) => DANCES[move] ?? DANCES.spin
