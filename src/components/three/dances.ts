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

/** One pose part of the way to another. Joints that either leaves out count as at rest. */
function blend(a: Pose, b: Pose, k: number): Pose {
  const out: Pose = {}
  for (const name of Object.keys(REST) as JointName[])
    if (a[name] || b[name]) out[name] = mix(a[name] ?? REST[name], b[name] ?? REST[name], k)
  for (const key of ['lift', 'drop', 'side', 'slide', 'turn'] as const)
    if (a[key] != null || b[key] != null) out[key] = (a[key] ?? 0) + ((b[key] ?? 0) - (a[key] ?? 0)) * k
  return out
}
/** Hits each pose in turn, one a beat, arriving in the first `snap` of the beat and then holding it. */
function hits(beat: number, poses: Pose[], snap = 0.4): Pose {
  const i = Math.floor(beat)
  const at = (n: number) => poses[((n % poses.length) + poses.length) % poses.length]
  return blend(at(i - 1), at(i), ease(Math.min(1, (beat - i) / snap)))
}

/**
 * Walking, or running at full speed. `phase` goes up by 2π for every two steps and `k` is how
 * fast, from 0 (standing) to 1.
 */
export function stride(phase: number, k: number, hasMic: boolean): Pose {
  const s = S(phase)
  const c = Math.cos(phase)
  const pose: Pose = {
    lHip: [-0.75 * s * k, 0, 0.03],
    rHip: [0.75 * s * k, 0, -0.03],
    lKn: [Math.max(0, c) * 1.05 * k, 0, 0],
    rKn: [Math.max(0, -c) * 1.05 * k, 0, 0],
    lSh: [0.75 * s * k, 0, 0.3],
    rSh: [-0.75 * s * k, 0, -0.3],
    lEl: [-0.2 - 0.8 * k, 0, 0],
    rEl: [-0.2 - 0.8 * k, 0, 0],
    center: [0.1 * k, 0, 0],
    spine: [0, s * 0.1 * k, 0],
    head: [-0.06 * k, 0, s * 0.03 * k],
    lift: Math.abs(c) * 0.06 * k,
  }
  return hasMic ? { ...pose, ...MIC_ARM } : pose
}

/** Off the ground: knees tucked, arms flung up. */
export const JUMP: Pose = {
  lSh: [-0.3, 0, 1.75],
  rSh: [-0.3, 0, -1.75],
  lEl: [-0.3, 0, 0],
  rEl: [-0.3, 0, 0],
  lHip: [-0.6, 0, 0.12],
  rHip: [-0.2, 0, -0.12],
  lKn: [1, 0, 0],
  rKn: [0.7, 0, 0],
  head: [-0.12, 0, 0],
}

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

export type Dance = {
  /** Seconds once through, when there's no music. */
  length: number
  /** Beats once through when there's music, so its steps land on the beat. */
  beats: number
  pose: (p: number, t: number, hasMic: boolean) => Pose
  heartAt?: number
  wink?: [number, number]
}

export const DANCES: Record<string, Dance> = {
  // Two turns with arms out, then a V.
  spin: {
    length: 1.9,
    beats: 4,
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
    beats: 8,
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
    beats: 6,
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
    beats: 6,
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
    beats: 4,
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
    beats: 4,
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
    beats: 6,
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
    beats: 6,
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
    beats: 8,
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
    beats: 6,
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
    beats: 6,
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
  // Straight arms swing across, in front and then behind, with the hips going the other way.
  floss: {
    length: 3.2,
    beats: 6,
    pose: (p) => {
      const k = hold(p, 0, 1, 0.06)
      const ph = p * PI * 12
      const s = S(ph)
      const reach = Math.cos(ph / 2) > 0 ? -0.6 : 0.5
      return {
        lSh: mix(REST.lSh, [reach, 0, 0.1 + s * 0.6], k),
        rSh: mix(REST.rSh, [reach, 0, -0.1 + s * 0.6], k),
        lEl: [-0.05, 0, 0],
        rEl: [-0.05, 0, 0],
        hips: [0, 0, s * 0.16 * k],
        side: -s * 0.09 * k,
        head: [0, 0, -s * 0.05 * k],
        lHip: [0, 0, 0.1 * k],
        rHip: [0, 0, -0.1 * k],
      }
    },
  },
  // Stiff arms at right angles that click from one pose to the next.
  robot: {
    length: 3.6,
    beats: 8,
    pose: (p) => {
      const pose = hits(
        p * 8,
        [
          { lSh: [0, 0, 1.45], lEl: [-1.55, 0, 0], rSh: [-0.1, 0, -0.35], rEl: [-1.55, 0, 0], head: [0, 0.5, 0], turn: 0.25 },
          { lSh: [0, 0, 1.45], lEl: [0, 0, 0], rSh: [-0.1, 0, -0.35], rEl: [-1.55, 0, 0], head: [0, 0, 0], turn: 0.25 },
          { lSh: [-0.1, 0, 0.35], lEl: [-1.55, 0, 0], rSh: [0, 0, -1.45], rEl: [-1.55, 0, 0], head: [0, -0.5, 0], turn: -0.25 },
          { lSh: [-0.1, 0, 0.35], lEl: [-1.55, 0, 0], rSh: [0, 0, -1.45], rEl: [0, 0, 0], head: [0, 0, 0.22], turn: -0.25 },
        ],
        0.22,
      )
      return blend({}, pose, hold(p, 0, 1, 0.06))
    },
  },
  // Arms straight out while a ripple runs from one hand to the other.
  armwave: {
    length: 3.2,
    beats: 6,
    pose: (p) => {
      const k = hold(p, 0, 1, 0.1)
      const w = (lag: number) => S(p * PI * 6 - lag) * k
      return {
        lSh: mix(REST.lSh, [0, 0, 1.45], k).map((v, i) => (i === 2 ? v + 0.35 * w(1.6) : v)) as V3,
        lEl: [0, 0, 0.55 * w(0.8)],
        lHand: [0, 0, 0.6 * w(0)],
        rSh: mix(REST.rSh, [0, 0, -1.45], k).map((v, i) => (i === 2 ? v + 0.35 * w(3) : v)) as V3,
        rEl: [0, 0, 0.55 * w(3.8)],
        rHand: [0, 0, 0.6 * w(4.6)],
        spine: [0, 0, 0.09 * w(2.3)],
        hips: [0, 0, -0.07 * w(2.3)],
        head: [0, 0, 0.12 * w(2.3)],
        side: 0.05 * w(2.3),
      }
    },
  },
  // Knees up on the spot, arms pumping.
  runningman: {
    length: 3,
    beats: 8,
    pose: (p) => {
      const k = hold(p, 0, 1, 0.06)
      const s = S(p * PI * 8)
      const [l, r] = [Math.max(0, s) * k, Math.max(0, -s) * k]
      return {
        lHip: [-1.15 * l + 0.4 * r, 0, 0.03],
        rHip: [-1.15 * r + 0.4 * l, 0, -0.03],
        lKn: [1.2 * l + 0.25 * r, 0, 0],
        rKn: [1.2 * r + 0.25 * l, 0, 0],
        lSh: mix(REST.lSh, [-0.7 - 0.45 * s, 0, 0.35], k),
        rSh: mix(REST.rSh, [-0.7 + 0.45 * s, 0, -0.35], k),
        lEl: [-1.3 * k, 0, 0],
        rEl: [-1.3 * k, 0, 0],
        spine: [0.1 * k, 0, 0],
        lift: 0.07 * Math.abs(s) * k,
        slide: -0.05 * Math.abs(s) * k,
        turn: 0.65 * k, // from the front the knees hardly show
      }
    },
  },
  // Hips one way, shoulders the other, sinking low and coming back up.
  twist: {
    length: 3.4,
    beats: 6,
    pose: (p) => {
      const k = hold(p, 0, 1, 0.08)
      const s = S(p * PI * 12) * k
      const low = S(p * PI) ** 2
      return {
        turn: s * 0.4,
        spine: [0.06 * low, -s * 0.75, 0],
        head: [0, s * 0.3, 0],
        lSh: mix(REST.lSh, [-0.55 + s * 0.35, 0, 0.6], k),
        rSh: mix(REST.rSh, [-0.55 - s * 0.35, 0, -0.6], k),
        lEl: [-1.1 * k, 0, 0],
        rEl: [-1.1 * k, 0, 0],
        lHip: [-0.6 * low, 0, 0.1],
        rHip: [-0.6 * low, 0, -0.1],
        lKn: [1.05 * low, 0, 0],
        rKn: [1.05 * low, 0, 0],
        drop: 0.1 * low,
      }
    },
  },
  // One arm points to the sky, then down across to the other hip.
  disco: {
    length: 3.2,
    beats: 8,
    pose: (p) => {
      const up: Pose = { rSh: [-0.2, 0, -UP], rEl: [0, 0, 0], lSh: [0, 0, 0.6], lEl: [-1.5, 0.6, 0], hips: [0, 0, 0.12], side: 0.08, head: [-0.1, -0.3, -0.1], rHip: [0, 0, -0.3] }
      const down: Pose = { rSh: [-0.75, 0, 0.45], rEl: [-0.1, 0, 0], lSh: [0, 0, 0.6], lEl: [-1.5, 0.6, 0], hips: [0, 0, -0.12], side: -0.08, head: [0.15, 0.3, 0.1], rHip: [-0.2, 0, -0.1], rKn: [0.4, 0, 0] }
      return blend({}, hits(p * 8, [up, down], 0.55), hold(p, 0, 1, 0.08))
    },
  },
  // Jump out into a star shape and back in.
  starjump: {
    length: 3,
    beats: 5,
    pose: (p) => {
      const k = hold(p, 0, 1, 0.05)
      const beat = p * 5
      const f = beat - Math.floor(beat)
      const air = S(f * PI)
      const out = air ** 0.7 * k
      const squat = (1 - air) ** 3 * k
      return {
        lift: air * 0.42 * k,
        drop: 0.09 * squat,
        lSh: mix(REST.lSh, [0, 0, 1.9], out),
        rSh: mix(REST.rSh, [0, 0, -1.9], out),
        lEl: [-0.2 * (1 - out), 0, 0],
        rEl: [-0.2 * (1 - out), 0, 0],
        lHip: [-0.5 * squat, 0, 0.045 + 0.6 * out],
        rHip: [-0.5 * squat, 0, -0.045 - 0.6 * out],
        lKn: [0.95 * squat, 0, 0],
        rKn: [0.95 * squat, 0, 0],
      }
    },
  },
  // Leaning back with an invisible guitar, strumming hard.
  airguitar: {
    length: 3.2,
    beats: 6,
    pose: (p, t) => {
      const k = hold(p, 0, 1, 0.08)
      const strum = S(t * 20) * k
      const nod = S(p * PI * 12)
      return {
        lSh: mix(REST.lSh, [-0.75, 0, 0.95], k),
        lEl: mix(REST.lEl, [-0.75, 0, 0], k),
        lHand: [0, 0.3 * S(t * 11) * k, 0],
        rSh: mix(REST.rSh, [-0.35 + 0.16 * strum, 0, -0.3], k),
        rEl: mix(REST.rEl, [-1.25 + 0.2 * strum, 0.5, 0], k),
        center: [-0.1 * k, 0, 0.05 * k],
        head: [0.22 * nod * k, 0.2 * k, 0],
        lHip: [0, 0, 0.32 * k],
        rHip: [-0.15 * k, 0, -0.2 * k],
        rKn: [(0.35 + 0.2 * nod) * k, 0, 0],
        hips: [0, 0, 0.06 * nod * k],
        turn: 0.3 * k,
      }
    },
  },
  // Elbows out like wings, flap, flap, wiggle.
  chicken: {
    length: 3.2,
    beats: 8,
    pose: (p) => {
      const k = hold(p, 0, 1, 0.06)
      const wiggle = p > 0.6 ? 1 : 0
      const flap = 0.5 + 0.5 * S(p * PI * 20)
      const w = S(p * PI * 24) * wiggle * k
      return {
        lSh: mix(REST.lSh, [0.15, 0, wiggle ? 0.5 : 0.45 + 0.75 * flap], k),
        rSh: mix(REST.rSh, [0.15, 0, wiggle ? -0.5 : -0.45 - 0.75 * flap], k),
        lEl: mix(REST.lEl, [-2, 0, 0], k),
        rEl: mix(REST.rEl, [-2, 0, 0], k),
        hips: [0, 0, w * 0.2],
        turn: w * 0.2,
        head: [wiggle ? 0 : 0.2 * flap * k, 0, 0],
        lHip: [-0.3 * k * (wiggle + 0.3), 0, 0.12],
        rHip: [-0.3 * k * (wiggle + 0.3), 0, -0.12],
        lKn: [0.6 * k * (wiggle + 0.3), 0, 0],
        rKn: [0.6 * k * (wiggle + 0.3), 0, 0],
        drop: 0.05 * k * (wiggle + 0.3),
      }
    },
  },
  // K-pop: galloping with crossed wrists, then a lasso in the air.
  ponyride: {
    length: 3.6,
    beats: 6,
    pose: (p) => {
      const k = hold(p, 0, 1, 0.06)
      const ph = p * PI * 12
      const s = S(ph)
      const lasso = p > 0.5
      const reins: Pose = {
        lSh: [-0.95 + 0.12 * s, 0, -0.15],
        rSh: [-0.95 + 0.12 * s, 0, 0.15],
        lEl: [-0.35, 0, 0],
        rEl: [-0.35, 0, 0],
      }
      const rope: Pose = {
        rSh: [-0.25 + 0.2 * S(ph * 1.5), 0, -1.85 + 0.15 * Math.cos(ph * 1.5)],
        rEl: [-0.5, 0, 0],
        lSh: [-0.95 + 0.12 * s, 0, 0.05],
        lEl: [-0.5, 0, 0],
      }
      return blend(
        {},
        {
          ...(lasso ? rope : reins),
          lHip: [-0.75 * Math.max(0, s), 0, 0.28],
          rHip: [-0.75 * Math.max(0, -s), 0, -0.28],
          lKn: [0.25 + 0.8 * Math.max(0, s), 0, 0],
          rKn: [0.25 + 0.8 * Math.max(0, -s), 0, 0],
          lift: 0.07 * Math.abs(s),
          drop: 0.04,
          side: 0.07 * s,
          head: [0.06, 0, 0.06 * s],
        },
        k,
      )
    },
  },
  // Stomp, stomp, clap.
  stompclap: {
    length: 3.2,
    beats: 8,
    pose: (p) => {
      const open: V3 = [-0.75, 0, 0.75]
      const stomp = (left: boolean): Pose => ({
        lSh: open,
        rSh: [open[0], 0, -open[2]],
        lEl: [-0.7, 0, 0],
        rEl: [-0.7, 0, 0],
        [left ? 'lHip' : 'rHip']: [-1, 0, left ? 0.45 : -0.45],
        [left ? 'lKn' : 'rKn']: [1.3, 0, 0],
        side: left ? -0.06 : 0.06,
        spine: [0, 0, left ? 0.06 : -0.06],
      })
      const clap: Pose = { lSh: [-1.35, 0, -0.18], rSh: [-1.35, 0, 0.18], lEl: [-0.15, 0, 0], rEl: [-0.15, 0, 0], head: [-0.1, 0, 0], lift: 0.05 }
      return blend({}, hits(p * 8, [stomp(true), stomp(false), clap, { ...clap, lSh: [-1.2, 0, 0.35], rSh: [-1.2, 0, -0.35] }], 0.45), hold(p, 0, 1, 0.06))
    },
  },
  // One hand behind the head, the other arm ticking round like a garden sprinkler.
  sprinkler: {
    length: 3.4,
    beats: 7,
    pose: (p) => {
      const k = hold(p, 0, 1, 0.08)
      const tick = Math.floor(p * 14) / 14
      const round = p < 0.8 ? -0.7 + tick * 1.75 : 0.7 - ((p - 0.8) / 0.2) * 1.4
      return {
        turn: round * k,
        rSh: mix(REST.rSh, [-1.4, 0, -0.2], k),
        rEl: mix(REST.rEl, [0, 0, 0], k),
        lSh: mix(REST.lSh, [0.1, 0, 1.75], k),
        lEl: mix(REST.lEl, [-1.9, 0, 0], k),
        head: [0.05 * S(p * PI * 28) * k, 0, 0],
        lKn: [0.2 * k, 0, 0],
        hips: [0, 0, 0.05 * S(p * PI * 14) * k],
      }
    },
  },
}

/** A dance under way: how far through it is (0 to 1), and the beat it started on if there's music. */
export type Going = { d: Dance; p: number; from: number | null }

/**
 * Moves a dance on by `dt` seconds or, with music, to where the beat has got to. Past the end, `p`
 * is 1 or more. Music that starts or stops part of the way through doesn't make it jump.
 */
export function advance(g: Going, dt: number, beat: number | null) {
  if (beat == null) {
    g.from = null
    g.p += dt / g.d.length
  } else {
    g.from ??= Math.floor(beat) - Math.floor(g.p * g.d.beats)
    g.p = Math.max(0, (beat - g.from) / g.d.beats)
  }
}

/** Back to the start for another go, keeping time. */
export function again(g: Going) {
  const times = Math.floor(g.p)
  g.p -= times
  if (g.from != null) g.from += times * g.d.beats
}

/** The dance for a move. Unknown moves get a spin. */
export const danceFor = (move: string) => DANCES[move] ?? DANCES.spin
