import {
  above,
  ball,
  below,
  both,
  box,
  clamp,
  grow,
  join,
  lerp,
  lock,
  not,
  overlap,
  placed,
  ring,
  smoothstep,
  star2d,
  tube,
  type P4,
  type Shape,
  type V3,
} from './sdf'

/**
 * The Build-A-Star characters: a collectible-figure look with a big round head, big eyes and a
 * small body. Every hair style, outfit and extra is sculpted here, then baked to a file by
 * bake.ts. Feet stand at y = 0; the star faces +z; the star's own left is +x.
 */

/** What a piece is made of. Colours are chosen in the browser from the child's picks. */
export type Role =
  'face' | 'skin' | 'hair' | 'main' | 'accent' | 'white' | 'dark' | 'pants' | 'gold' | 'sole'

export type Piece = {
  role: Role
  /** The joint it moves with. Arms and legs are sculpted once, for the left, and mirrored. */
  joint: 'head' | 'spine' | 'hips' | 'arm' | 'leg' | 'hand' | `swing${number}`
  shape: Shape
  lo: V3
  hi: V3
  step: number
}
export type Model = {
  pieces: Piece[]
  /** Places the browser needs: where loose hair swings from, and where hats and bows sit. */
  spots: Record<string, V3>
}

/** Girls and boys get their own cut of every hair style and outfit. */
export type Body = 'girl' | 'boy'

const { sin, cos, PI, abs, min, max, hypot } = Math

// ---------- the figure's measurements ----------
const HEAD: V3 = [0, 1.66, 0]
const HEAD_R: V3 = [0.47, 0.455, 0.445]
const [HX, HY] = HEAD
const NECK = 1.2
const SHOULDER = 1.07
/** How far out the shoulders are. */
const WIDE = { girl: 0.18, boy: 0.208 }
const ELBOW = 0.835
const HAND = 0.62
const HIP = 0.62
const LEG_X = 0.1
const KNEE = 0.34
const WAIST = 0.81
/** How far forward and back the body is, compared with its width. */
const DEEP = 0.78
const ARM = [0.066, 0.057, 0.047]
const LEG = [0.092, 0.074, 0.06]
/** The painted eyes' middles (idolFace.ts paints them here). */
const EYE: [number, number] = [0.186, HY - 0.089]

export const joints = (body: Body): Record<string, V3> => ({
  center: [0, HIP + 0.1, 0],
  hips: [0, HIP + 0.02, 0],
  spine: [0, HIP + 0.06, 0],
  head: [0, NECK + 0.02, 0],
  lSh: [WIDE[body], SHOULDER, 0],
  lEl: [WIDE[body], ELBOW, 0],
  lHand: [WIDE[body], HAND, 0],
  lHip: [LEG_X, HIP, 0],
  lKn: [LEG_X, KNEE, 0],
})

// ---------- head ----------
const headBall = join(0.16, ball(HEAD, HEAD_R), ball([0, HY - 0.17, 0.06], [0.335, 0.265, 0.34]))
const ears = both(ball([0.46, HY - 0.13, -0.01], [0.055, 0.085, 0.06]))
const nose = ball([0, HY - 0.14, 0.438], [0.024, 0.018, 0.026])
const headShape = join(0.035, headBall, ears, nose)

// ---------- hair ----------
const HAIR_R: V3 = [HEAD_R[0] + 0.03, HEAD_R[1] + 0.035, HEAD_R[2] + 0.03]

/** A spot on the hair: degrees up from the middle, degrees round from the front, and how far out. */
function onHair(up: number, round: number, out = 0): V3 {
  const a = (up * PI) / 180
  const b = (round * PI) / 180
  const d: V3 = [sin(b) * cos(a), sin(a), cos(b) * cos(a)]
  const k = 1 / hypot(d[0] / HAIR_R[0], d[1] / HAIR_R[1], d[2] / HAIR_R[2]) + out
  return [HX + d[0] * k, HY + d[1] * k, d[2] * k]
}

/** A lock lying on the head from one spot to another, thick in the middle, pointed at its end. */
function lay(
  from: [number, number],
  to: [number, number],
  r: number,
  { lift = 0, middle = 0.45, start = 0.5 } = {},
): Shape {
  const n = 34
  const points: P4[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const thick =
      t < middle
        ? lerp(r * start, r, smoothstep(0, middle, t))
        : lerp(r, 0.012, smoothstep(middle, 1.05, t) ** 1.15)
    const at = onHair(
      lerp(from[0], to[0], t ** 1.25),
      lerp(from[1], to[1], t),
      lift * t * t - thick * 0.42,
    )
    points.push([...at, thick])
  }
  return lock(points)
}

/** A free lock: a smooth curve through the points. */
function curve(points: V3[], r: number[]): Shape {
  const out: P4[] = []
  const last = points.length - 1
  const at = (i: number) => points[clamp(i, 0, last)]
  for (let i = 0; i < last; i++)
    for (let s = 0; s < 16; s++) {
      const t = s / 16
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
      const p = [0, 1, 2].map(
        (k) =>
          0.5 *
          (2 * b[k] +
            (c[k] - a[k]) * t +
            (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
            (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t),
      )
      out.push([p[0], p[1], p[2], lerp(r[i], r[i + 1], t)])
    }
  out.push([...points[last], r[last]])
  return lock(out)
}

/** A round bun with the hair wound round it. */
const bun = (c: V3, r: number): Shape => {
  return (x, y, z) => {
    const [X, Y, Z] = [x - c[0], y - c[1], z - c[2]]
    const d = hypot(X, Y, Z)
    const down = Math.acos(clamp(Y / (d || 1), -1, 1))
    const wound = cos(2 * Math.atan2(X, Z) + 9 * down) * sin(down)
    return (d - r - 0.011 * wound) * 0.8
  }
}

type Fringe = [round: number, down: number, r: number][]
const SOFT_FRINGE: Fringe = [
  [-58, -16, 0.1],
  [-38, 1, 0.115],
  [-15, 9, 0.12],
  [9, 6, 0.12],
  [33, 0, 0.115],
  [56, -18, 0.1],
]
const SHORT_FRINGE: Fringe = [
  [-54, 4, 0.1],
  [-34, 14, 0.115],
  [-11, 19, 0.12],
  [13, 16, 0.12],
  [36, 8, 0.115],
  [56, -2, 0.1],
]
const fringe = (list: Fringe) => list.map(([a, b, r]) => lay([82, a * 0.55], [b, a], r))
const sides = (end: number, r: number) =>
  [1, -1].map((s) => lay([48, s * 62], [end, s * 76], r, { lift: 0.02, middle: 0.4, start: 0.8 }))
const back = (end: number, r = 0.105) =>
  [88, 112, 136, 160, 184, 208, 232, 256, 272].map((a) =>
    lay([70, a], [end + ((a * 7) % 11) - 5, a], r, { lift: 0.01, middle: 0.55, start: 0.8 }),
  )

/** Hair combed back off the forehead. */
const combedBack = () =>
  [-60, -40, -20, 0, 20, 40, 60].map((a) =>
    lay([31 - abs(a) * 0.34, a], [84, a * 1.5], 0.115, { lift: 0.03, middle: 0.6, start: 0.12 }),
  )
/** Short hair round the back, above the neck. */
const shortBack = () => back(-14, 0.085)

/** Curls spread evenly over the head, clear of the face. */
function curls(
  count: number,
  r: number,
  out: number,
  hairline: number,
  low: number,
  /** Short curls low down, growing longer toward the top. */
  faded = false,
) {
  const list: Shape[] = []
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 1.6
    const a = i * 2.39996
    const s = Math.sqrt(max(0, 1 - y * y))
    const up = (Math.asin(y) * 180) / PI
    const round = (Math.atan2(cos(a) * s, sin(a) * s) * 180) / PI
    const side = abs(round)
    if (side < 72 && up < hairline - side * 0.2) continue
    if (up < low || (side >= 72 && side < 94 && up < -14)) continue
    const long = faded ? smoothstep(low - 12, 62, up) : 1
    const size = (r + ((i * 7) % 5) * 0.008) * lerp(0.62, 1, long)
    const c = onHair(
      up,
      round,
      (up < 45 && side < 72 && !faded ? out * 0.55 : out) * long - (1 - long) * 0.045,
    )
    list.push(ball(c, [size, size, size]))
  }
  return list
}

/** A tail hanging from a hair tie on the star's left (or right, with side = -1). */
function tail(up: number, round: number, side: 1 | -1, long: number, wide: number) {
  const b = onHair(up, round, 0.02)
  const strand = (dx: number, dz: number, l: number, r: number) =>
    curve(
      [
        [b[0] - 0.03 * side, b[1] - 0.02, b[2]],
        [b[0] + side * (0.13 * wide + dx * 0.3), b[1] + 0.1 * long, b[2] - 0.03 + dz * 0.3],
        [b[0] + side * (0.27 * wide + dx), b[1] - 0.1 * long, b[2] - 0.04 + dz],
        [b[0] + side * (0.27 * wide + dx * 1.2), b[1] - 0.42 * l * long, b[2] - 0.03 + dz],
        [b[0] + side * (0.17 * wide + dx * 0.8), b[1] - 0.72 * l * long, b[2] + 0.02 + dz * 0.6],
      ],
      [0.05, 0.085 * r, 0.125 * r, 0.1 * r, 0.012],
    )
  return {
    hair: join(
      0.012,
      strand(0, 0, 1, 1),
      strand(0.06, 0.05, 0.88, 0.8),
      strand(-0.07, 0.06, 0.94, 0.8),
      strand(0.02, -0.09, 0.9, 0.85),
    ),
    tie: placed(
      ring([0, 0, 0], 0.068, 0.034),
      [b[0] + 0.035 * side, b[1] + 0.04, b[2] - 0.01],
      [0, 0, -0.85 * side],
    ),
    pivot: b,
  }
}

export const HAIR = [
  'short',
  'curly',
  'long',
  'bun',
  'pigtails',
  'spiky',
  'afro',
  'ponytail',
  'bob',
] as const

export function hairModel(style: (typeof HAIR)[number], body: Body): Model {
  const boy = body === 'boy'
  let locks: Shape[] = []
  let melt = 0.026
  const tails: ReturnType<typeof tail>[] = []
  let tie: Shape | null = null
  let longest = 0.42
  /** Where the bun sits, for styles with one. */
  const knot = { up: 78, r: 0.165 }
  /** Cut short at the sides, with the ears showing. */
  let cropped = boy
  switch (boy ? `${style}-boy` : style) {
    case 'short-boy':
      // Short sides, longer on top and brushed up to one side.
      locks = [
        ...(
          [
            [-50, 13, 0.09],
            [-32, 22, 0.11],
            [-10, 27, 0.12],
            [14, 25, 0.12],
            [38, 16, 0.105],
          ] as Fringe
        ).map(([a, b, r]) => lay([76, a * 0.4 - 50], [b, a + 8], r, { lift: 0.075 })),
        ...shortBack(),
      ]
      break
    case 'curly-boy':
      melt = 0.022
      locks = curls(170, 0.08, 0.1, 27, 2, true)
      break
    case 'afro-boy':
      melt = 0.022
      locks = curls(190, 0.088, 0.24, 28, 4, true)
      break
    case 'long-boy':
      // To the shoulders, parted in the middle and tucked behind the ears.
      longest = 0.62
      locks = [1, -1].flatMap((k) => [
        lay([80, k * 10], [10, k * 60], 0.12, { lift: 0.03 }),
        lay([74, k * 30], [-12, k * 74], 0.11, { lift: 0.02 }),
      ])
      for (const a of [102, 122, 142, 162, 180, 198, 218, 238, 258]) {
        const c = onHair(-24, a, 0.0)
        const end = HY - 0.63 + ((a * 13) % 7) * 0.014
        locks.push(
          curve(
            [
              onHair(66, a, -0.05),
              onHair(16, a, -0.03),
              c,
              [c[0] * 0.95, lerp(c[1], end, 0.5), c[2] * 0.92 - 0.02],
              [c[0] * 1.08, end, c[2] * 1.02 - 0.03],
            ],
            [0.07, 0.1, 0.105, 0.085, 0.014],
          ),
        )
      }
      break
    case 'bun-boy': {
      knot.up = 66
      knot.r = 0.13
      locks = [...combedBack(), ...shortBack(), bun(onHair(knot.up, 180, 0.1), knot.r)]
      tie = placed(ring([0, 0, 0], 0.09, 0.03), onHair(knot.up, 180, 0.01), [-0.45, 0, 0])
      break
    }
    case 'pigtails-boy':
      // Two short tufts.
      locks = [...fringe(SHORT_FRINGE), ...shortBack()]
      tails.push(tail(44, 96, 1, 0.42, 0.6), tail(44, -96, -1, 0.42, 0.6))
      break
    case 'ponytail-boy':
      locks = [...combedBack(), ...shortBack()]
      tails.push(tail(56, 128, 1, 0.6, 0.72))
      break
    case 'spiky-boy':
      locks = [
        ...fringe([
          [-46, 14, 0.09],
          [-24, 23, 0.11],
          [2, 26, 0.115],
          [28, 21, 0.11],
          [48, 12, 0.09],
        ]),
        ...shortBack(),
        ...[
          [48, -34, 0.24, 0.1],
          [54, -2, 0.3, 0.115],
          [48, 32, 0.25, 0.105],
          [74, -60, 0.32, 0.12],
          [80, 30, 0.36, 0.125],
          [58, 74, 0.24, 0.105],
          [54, -80, 0.22, 0.1],
          [66, 140, 0.27, 0.11],
          [58, 190, 0.24, 0.105],
          [64, 235, 0.27, 0.11],
          [34, 120, 0.14, 0.085],
          [34, 165, 0.14, 0.085],
          [34, 205, 0.14, 0.085],
          [34, 245, 0.14, 0.085],
        ].map(([up, a, h, r]) =>
          curve(
            [onHair(up, a, -0.09), onHair(up + 2, a + 4, h * 0.45), onHair(up + 7, a + 10, h)],
            [r, r * 0.68, 0.012],
          ),
        ),
      ]
      break
    case 'bob-boy':
      // Curtains: parted in the middle, falling to the cheekbones.
      cropped = false
      locks = [
        ...[1, -1].flatMap((k) => [
          lay([82, k * 6], [4, k * 42], 0.12, { lift: 0.05 }),
          lay([80, k * 22], [-12, k * 62], 0.12, { lift: 0.04 }),
          lay([74, k * 44], [-20, k * 82], 0.11, { lift: 0.03 }),
        ]),
        ...back(-24, 0.11),
      ]
      break
    case 'short':
      // A soft pixie cut, with long wisps in front of the ears.
      locks = [...fringe(SHORT_FRINGE), ...sides(-46, 0.066), ...back(-44)]
      break
    case 'curly':
      melt = 0.022
      locks = curls(120, 0.082, 0.035, 26, -46)
      break
    case 'afro':
      melt = 0.022
      locks = curls(150, 0.09, 0.09, 27, -30)
      break
    case 'long':
      longest = 0.8
      locks = [...fringe(SOFT_FRINGE), ...sides(-50, 0.075)]
      for (const a of [84, 104, 128, 152, 180, 208, 232, 256, 276]) {
        const k = a > 180 ? -1 : 1
        const c = onHair(-20, a, 0.01)
        const x = c[0] * 1.02 + (k * abs(180 - a) * 0.02) / 96
        const z = min(c[2], -0.02) - 0.02
        const end = HY - 0.98 + ((a * 13) % 7) * 0.012
        locks.push(
          curve(
            [
              onHair(66, a, -0.05),
              onHair(20, a, -0.02),
              c,
              [x * 1.03, lerp(c[1], end, 0.55), z * 0.95 - 0.02],
              [x * 0.9, end, z * 0.85],
            ],
            [0.07, 0.11, 0.115, 0.1, 0.014],
          ),
        )
      }
      break
    case 'bun': {
      const c = onHair(knot.up, 180, 0.085)
      locks = [...fringe(SOFT_FRINGE), ...sides(-34, 0.058), ...back(-38), bun(c, knot.r)]
      tie = placed(ring([0, 0, 0], 0.115, 0.032), onHair(79, 180, 0.0), [-0.2, 0, 0])
      break
    }
    case 'pigtails':
      locks = [...fringe(SOFT_FRINGE), ...sides(-30, 0.055), ...back(-36)]
      tails.push(tail(16, 100, 1, 0.8, 0.72), tail(16, -100, -1, 0.8, 0.72))
      break
    case 'ponytail':
      // Gathered high on one side, so it shows from the front too.
      locks = [...fringe(SOFT_FRINGE), ...sides(-42, 0.066), ...back(-38)]
      tails.push(tail(48, 118, 1, 1, 1))
      break
    case 'spiky':
      // Swept up and to one side, like a stage quiff.
      locks = [
        ...(
          [
            [-56, 2, 0.1],
            [-36, 13, 0.115],
            [-13, 19, 0.12],
            [11, 14, 0.12],
            [34, 8, 0.115],
            [56, -2, 0.1],
          ] as Fringe
        ).map(([a, b, r]) => lay([80, a * 0.4 - 20], [b, a], r, { lift: 0.035 })),
        ...sides(-46, 0.066),
        ...back(-46, 0.1),
        ...[
          [62, -50, 0.2, 0.1],
          [70, -10, 0.26, 0.115],
          [66, 35, 0.23, 0.11],
          [56, 80, 0.18, 0.1],
          [72, 140, 0.2, 0.11],
          [60, 190, 0.17, 0.1],
          [66, 240, 0.2, 0.11],
          [50, -88, 0.16, 0.095],
          [34, 115, 0.13, 0.09],
          [34, -115, 0.13, 0.09],
          [36, 160, 0.13, 0.09],
          [36, 205, 0.13, 0.09],
        ].map(([up, a, h, r]) =>
          curve(
            [onHair(up + 6, a, -0.09), onHair(up, a + 8, h * 0.45), onHair(up - 5, a + 24, h)],
            [r, r * 0.72, 0.012],
          ),
        ),
      ]
      break
    case 'bob':
      // Curves in under the chin.
      locks = fringe(SOFT_FRINGE)
      for (const a of [66, 86, 108, 132, 156, 180, 204, 228, 252, 274, 294]) {
        const t = onHair(-46, a, 0.07)
        locks.push(
          curve(
            [
              onHair(72, a, -0.04),
              onHair(30, a, -0.02),
              onHair(-20, a, 0.05),
              [t[0] * 0.96, HY - 0.42, t[2] * 0.96],
            ],
            [0.06, 0.105, 0.115, 0.03],
          ),
        )
      }
  }

  const opening = ball([0, HY - 0.34, HEAD_R[2]], [HEAD_R[0] * 0.87, 0.6, HEAD_R[2] * 0.98])
  const nape: Shape = (_x, y, z) => HY - 0.4 - y + max(0, z + 0.1) * 0.55
  const shaved = grow(ball(HEAD, HAIR_R), -0.012)
  const cap = cropped
    ? overlap(
        0.02,
        shaved,
        not(ball([0, HY - 0.3, HEAD_R[2]], [HEAD_R[0] * 0.93, 0.62, HEAD_R[2] * 0.98])),
        // Round the ears, then down to a short neckline.
        not(both(ball([0.5, HY - 0.17, 0.02], [0.16, 0.17, 0.13]))),
        (_x, y, z) => HY - 0.37 - y + max(0, z + 0.1) * 0.5,
      )
    : overlap(0.03, ball(HEAD, HAIR_R), not(opening), nape)
  const all = join(melt, cap, ...locks)
  const hair: Shape = (x, y, z) => max(all(x, y, z), -(headBall(x, y, z) + 0.012))

  const pad = 0.36
  const pieces: Piece[] = [
    {
      role: 'face',
      joint: 'head',
      shape: headShape,
      lo: [-0.57, HY - 0.62, -0.5],
      hi: [0.57, HY + 0.49, 0.54],
      step: 0.016,
    },
    {
      role: 'hair',
      joint: 'head',
      shape: hair,
      lo: [-HEAD_R[0] - pad, HY - HEAD_R[1] - longest, -HEAD_R[2] - pad],
      hi: [HEAD_R[0] + pad, HY + HEAD_R[1] + pad, HEAD_R[2] + pad * 0.6],
      step: 0.0125,
    },
  ]
  const spots: Model['spots'] = {}
  const around = (c: V3, r: number): [V3, V3] => [
    [c[0] - r, c[1] - r, c[2] - r],
    [c[0] + r, c[1] + r, c[2] + r],
  ]
  if (tie) {
    const [lo, hi] = around(onHair(knot.up, 180, 0), 0.18)
    pieces.push({ role: 'accent', joint: 'head', shape: tie, lo, hi, step: 0.01 })
  }
  tails.forEach((t, i) => {
    const s = t.pivot[0] < 0 ? -1 : 1
    const [x0, x1] = [t.pivot[0] - s * 0.13, t.pivot[0] + s * 0.56]
    spots[`swing${i}`] = t.pivot
    pieces.push(
      {
        role: 'hair',
        joint: `swing${i}`,
        shape: t.hair,
        lo: [min(x0, x1), t.pivot[1] - 0.8, t.pivot[2] - 0.3],
        hi: [max(x0, x1), t.pivot[1] + 0.3, t.pivot[2] + 0.3],
        step: 0.0125,
      },
      {
        role: 'accent',
        joint: `swing${i}`,
        shape: t.tie,
        lo: [t.pivot[0] - 0.17, t.pivot[1] - 0.12, t.pivot[2] - 0.15],
        hi: [t.pivot[0] + 0.17, t.pivot[1] + 0.22, t.pivot[2] + 0.15],
        step: 0.01,
      },
    )
  })

  // Where hats, bows, flowers and headphones meet this hair.
  const surface = (d: V3): V3 => {
    let r = 1.2
    for (let i = 0; i < 200 && r > 0.3; i++) {
      const gap = hair(d[0] * r, HY + d[1] * r, d[2] * r)
      if (gap < 0.001) break
      r -= max(0.001, gap * 0.7)
    }
    return [d[0] * r, HY + d[1] * r, d[2] * r]
  }
  const toward = (up: number, round: number): V3 => {
    const [a, b] = [(up * PI) / 180, (round * PI) / 180]
    return [sin(b) * cos(a), sin(a), cos(b) * cos(a)]
  }
  let top = 0
  for (const [x, z] of [
    [0, 0],
    [0.12, 0],
    [-0.12, 0],
    [0, 0.12],
    [0, -0.12],
  ])
    for (let y = HY + 0.85; y > HY + 0.4; y -= 0.004)
      if (hair(x, y, z) < 0) {
        top = max(top, y)
        break
      }
  // Hats sit down among the spikes, and over a bun.
  const level = { spiky: HY + (boy ? 0.49 : 0.53), bun: HY + 0.47 }[style as string]
  spots.top = [0, level ?? top, style === 'bun' && !boy ? onHair(knot.up, 180, 0.085)[2] : -0.02]
  spots.bow = surface(toward(50, 36))
  spots.flower = surface(toward(27, 52))
  spots.wide = [max(...[-10, 0, 10].map((up) => surface(toward(up, -96))[0] * -1)), HY, 0]
  return { pieces, spots }
}

// ---------- body ----------
const SY = SHOULDER
const neck = tube([0, SY - 0.04, 0], [0, NECK + 0.06, 0], 0.075, 0.07)
const NECK_R = 0.1

const leg = (g: number, g2 = g, g3 = g2) =>
  join(
    0.02,
    tube([LEG_X, HIP, 0], [LEG_X * 1.02, KNEE, 0], LEG[0] + g, LEG[1] + g2),
    tube([LEG_X * 1.02, KNEE, 0], [LEG_X * 1.05, 0.09, -0.005], LEG[1] + g2, LEG[2] + g3),
  )
const FOOT = LEG_X * 1.05
const shoeForm = join(
  0.05,
  ball([FOOT, 0.07, 0.075], [0.082, 0.062, 0.09]),
  tube([FOOT, 0.075, 0.05], [FOOT, 0.075, -0.03], 0.07, 0.068),
  tube([FOOT, 0.08, -0.012], [FOOT, 0.14, -0.015], 0.068, 0.066),
)
const shoe = overlap(0.008, shoeForm, above(0.03))
const sole = overlap(
  0.014,
  (x, _y, z) => shoeForm(x, 0.075, z) - 0.013,
  (_x, y) => abs(y - 0.026) - 0.026,
)

/** A band of cloth round a limb or the waist. */
const band = (f: Shape, y: number, half: number, g: number, round = 0.012) =>
  overlap(round, grow(f, g), (_x, b) => abs(b - y) - half)
/** The neck hole of a top. */
const neckline = (low: number, z: number, r1: number, r2: number) =>
  not(tube([0, SY + low, z], [0, SY + 0.25, z], NECK_R * r1, NECK_R * r2))
const collar = (R: number, r: number, y: number, tilt: number, z = 0) =>
  placed(ring([0, 0, 0], R, r, [1, 1, 0.9]), [0, y, z], [tilt, 0, 0])
/** A star raised on the front of a top. */
const badge = (f: Shape, g: number, y0: number, R: number) =>
  overlap(0.006, grow(f, g), (x, y, z) => max(star2d(R, R * 0.5, x, y - y0) - 0.006, -z))
/** How far forward the surface is at this spot. */
function frontOf(f: Shape, x: number, y: number) {
  let [a, b] = [0, 0.7]
  for (let i = 0; i < 30; i++) {
    const m = (a + b) / 2
    if (f(x, y, m) < 0) a = m
    else b = m
  }
  return a
}

/** The parts that differ between girls and boys: shoulders, chest, waist and hips. */
function figure(body: Body) {
  const SX = WIDE[body]
  const [chest, waist, hips] = body === 'boy' ? [0.186, 0.164, 0.158] : [0.164, 0.138, 0.17]
  const torso = join(
    0.09,
    tube([0, HIP + 0.03, 0], [0, HIP + 0.05, 0], hips, hips - 0.004, [1, 0.62, DEEP]),
    tube([0, WAIST, 0], [0, WAIST + 0.02, 0], waist, waist, [1, 1, DEEP]),
    tube([0, SY - 0.071, 0], [0, SY - 0.061, 0], chest, chest - 0.008, [1, 0.74, DEEP]),
    both(ball([SX * 0.72, SY - 0.015, 0], [ARM[0] * 1.35, ARM[0] * 0.95, ARM[0] * 1.05])),
  )
  /** The left arm, hanging straight down, grown by g at the shoulder, elbow and wrist. */
  const arm = (g: number, g2 = g, g3 = g2) =>
    join(
      0.02,
      tube([SX, SY, 0], [SX, ELBOW, 0], ARM[0] + g, ARM[1] + g2),
      tube([SX, ELBOW, 0], [SX, HAND + 0.02, 0], ARM[1] + g2, ARM[2] + g3),
    )
  const inHand = (x: number, y: number, z: number): V3 => [SX + x * 0.92, HAND + y * 0.92, z * 0.92]
  const hand = join(
    0.018,
    ball(inHand(0, -0.045, 0), [0.039, 0.053, 0.048]),
    tube(inHand(-0.012, -0.03, 0.035), inHand(-0.03, -0.075, 0.062), 0.0175, 0.0147),
    ...[-0.034, -0.012, 0.011, 0.032].map((z, i) =>
      tube(
        inHand(0.004, -0.075, z),
        inHand(-0.014, -0.118 + abs(i - 1.4) * 0.008, z * 0.92),
        0.017,
        0.0143,
      ),
    ),
  )
  const cuff = (g: number, y: number, half: number) => band(arm(0), y, half, g)
  return { SX, torso, arm, hand, cuff }
}

export const OUTFITS = ['tee', 'jacket', 'hoodie', 'dress', 'tux', 'sequin'] as const

export function outfitModel(style: (typeof OUTFITS)[number], body: Body): Model {
  const boy = body === 'boy'
  const { SX, torso, arm, hand, cuff } = figure(body)
  const pieces: Piece[] = []
  const boxes: Record<string, [V3, V3]> = {
    spine: [
      [-0.32, HIP - 0.2, -0.36],
      [0.32, SY + 0.2, 0.34],
    ],
    hips: [
      [-0.42, 0.28, -0.42],
      [0.42, SY - 0.1, 0.42],
    ],
    arm: [
      [SX - 0.17, HAND - 0.2, -0.15],
      [SX + 0.17, SY + 0.15, 0.16],
    ],
    leg: [
      [LEG_X - 0.17, -0.02, -0.17],
      [LEG_X + 0.18, HIP + 0.14, 0.22],
    ],
  }
  const add = (role: Role, joint: Piece['joint'], step: number, shape: Shape) =>
    pieces.push({ role, joint, shape, lo: boxes[joint][0], hi: boxes[joint][1], step })

  add('skin', 'spine', 0.014, neck)
  const longSleeves = style === 'jacket' || style === 'hoodie' || style === 'tux'
  add(
    'skin',
    'arm',
    0.0095,
    longSleeves
      ? join(0.015, hand, overlap(0.004, arm(0), below(HAND + 0.05)))
      : join(0.02, arm(0), hand),
  )

  /** A jacket front: open in a V from `hem`, with lapels along the edge. */
  const jacketFront = (hem: number, slope: number, gap: number) => {
    const open = (y: number) => gap + max(0, y - hem) * slope
    return {
      open,
      cut: ((x, y, z) => max(abs(x) - open(y), -z)) as Shape,
      lapel: ((x, y, z) => {
        const w = 0.052 * smoothstep(hem + 0.02, SY - 0.05, y) + 0.012
        return max(abs(abs(x) - open(y) - w * 0.55) - w * 0.62, -z, hem - 0.002 - y)
      }) as Shape,
    }
  }

  switch (style) {
    case 'tee': {
      const top = join(
        0.06,
        grow(torso, 0.03),
        boy
          ? tube([0, HIP + 0.02, 0], [0, WAIST + 0.06, 0], 0.212, 0.212, [1, 0.8, DEEP * 1.03])
          : tube([0, HIP + 0.05, 0], [0, HIP + 0.07, 0], 0.196, 0.18, [1, 0.8, DEEP * 1.03]),
      )
      const sleeveEnd = ELBOW + (boy ? 0.005 : 0.055)
      const sleeve = boy ? arm(0.04, 0.062) : arm(0.03, 0.044)
      add(
        'main',
        'spine',
        0.0105,
        overlap(
          0.014,
          top,
          above(boy ? HIP - 0.035 : HIP + 0.03),
          neckline(0.005, 0.02, 0.92, 1.25),
        ),
      )
      add(
        'accent',
        'spine',
        0.0085,
        join(
          0,
          overlap(0.004, collar(NECK_R, 0.014, SY + 0.022, 0.16, 0.008)),
          badge(top, 0.01, SY - 0.21, 0.08),
        ),
      )
      add('main', 'arm', 0.01, overlap(0.014, sleeve, above(sleeveEnd)))
      add(
        'accent',
        'arm',
        0.0095,
        overlap(0.008, grow(sleeve, 0.004), (_x, y) => abs(y - sleeveEnd - 0.005) - 0.013),
      )
      break
    }
    case 'jacket': {
      // A stage jacket, cropped for girls: lapels, gold buttons and shoulder pads.
      const hem = boy ? HIP + 0.05 : WAIST - 0.045
      const g = 0.032
      const { open, cut, lapel } = jacketFront(hem, boy ? 0.12 : 0.17, 0.028)
      add(
        'white',
        'spine',
        0.013,
        overlap(
          0.01,
          grow(torso, 0.009),
          above(HIP + 0.02),
          not(collar(0.095, 0.045, SY + 0.045, 0.18)),
        ),
      )
      add(
        'main',
        'spine',
        0.0105,
        overlap(0.014, grow(torso, g), above(hem), not(cut), neckline(-0.02, 0, 0.95, 1.1)),
      )
      add(
        'accent',
        'spine',
        0.0095,
        join(
          0.012,
          overlap(0.007, grow(torso, g + 0.014), lapel, neckline(0.02, 0, 0.8, 1)),
          collar(0.112, 0.026, SY + 0.028, 0.22, -0.012),
          band(torso, hem + 0.014, 0.015, g + 0.01, 0.008),
        ),
      )
      add(
        'gold',
        'spine',
        0.0075,
        join(
          0,
          ...[0, 1, 2].map((i) => {
            const y = hem + 0.055 + i * 0.055
            const x = open(y) + 0.036
            return both(ball([x, y, frontOf(torso, x, y) + g + 0.016], [0.013, 0.013, 0.008]))
          }),
          both(
            overlap(
              0.006,
              ball(
                [SX * 0.93, SY + 0.012, 0],
                [ARM[0] * 1.55 + 0.017, ARM[0] * 0.95 + 0.017, ARM[0] * 1.5 + 0.017],
              ),
              above(SY + 0.035),
            ),
          ),
        ),
      )
      add('main', 'arm', 0.01, overlap(0.01, arm(0.026, 0.022, 0.026), above(HAND + 0.022)))
      add('accent', 'arm', 0.0095, cuff(0.036, HAND + 0.04, 0.026))
      break
    }
    case 'hoodie': {
      // Long and loose for boys, cropped for girls.
      const low = boy ? HIP + 0.01 : HIP + 0.09
      const wide = boy ? 0.236 : 0.214
      const puff = join(
        0.07,
        grow(torso, 0.05),
        tube([0, low + 0.06, 0], [0, WAIST, 0], wide, wide, [1, 0.8, DEEP * 1.05]),
      )
      const hood = join(
        0.05,
        placed(ring([0, 0, 0], 0.142, 0.058, [1, 1, 0.95]), [0, SY + 0.05, -0.03], [0.38, 0, 0]),
        ball([0, SY - 0.01, -0.183], [0.13, 0.12, 0.07]),
      )
      add(
        'main',
        'spine',
        0.0115,
        join(0, overlap(0.02, puff, above(low + 0.02), neckline(0, 0.04, 0.75, 1.3)), hood),
      )
      const pocket: Shape = (x, y, z) =>
        max(abs(y - low - 0.085) - 0.045, abs(x) - 0.112 + (y - low - 0.04) * 0.35, -z)
      add(
        'accent',
        'spine',
        0.0105,
        join(
          0,
          overlap(
            0.012,
            tube([0, low + 0.01, 0], [0, low + 0.03, 0], wide - 0.02, wide - 0.02, [
              1,
              0.9,
              DEEP * 1.06,
            ]),
            (_x, y) => abs(y - low) - 0.028,
          ),
          overlap(0.014, grow(puff, 0.013), pocket),
        ),
      )
      const string: P4[] = [0, 0.33, 0.66, 1].map((t) => {
        const [x, y] = [0.042 + t * 0.012, SY - 0.02 - t * 0.15]
        return [x, y, frontOf(puff, x, y) + 0.008, 0.0085]
      })
      add(
        'white',
        'spine',
        0.0075,
        both(
          join(
            0.004,
            lock(string),
            ball([0.055, SY - 0.18, frontOf(puff, 0.055, SY - 0.18) + 0.009], [0.013, 0.02, 0.013]),
          ),
        ),
      )
      add('main', 'arm', 0.0105, overlap(0.012, arm(0.036, 0.04, 0.052), above(HAND + 0.05)))
      add('accent', 'arm', 0.0095, cuff(0.026, HAND + 0.04, 0.03))
      break
    }
    case 'dress': {
      if (boy) {
        // The twirl top: a long stage tunic that flares when it spins, with a sash.
        const hem = HIP - 0.1
        const flared: Shape = (x, y, z) => {
          const t = clamp((WAIST - y) / (WAIST - hem))
          const fold = cos(Math.atan2(x, z) * 7)
          return max(
            (abs(hypot(x, z / 0.9) - lerp(0.178, 0.285, t) - 0.014 * t * fold) - 0.013) * 0.85,
            y - WAIST,
            hem - 0.05 * smoothstep(0.1, -0.1, z) - y,
          )
        }
        add('main', 'hips', 0.0105, overlap(0.008, flared))
        add(
          'main',
          'spine',
          0.0105,
          overlap(0.012, grow(torso, 0.026), above(WAIST - 0.03), neckline(0, 0.03, 0.9, 1.25)),
        )
        add(
          'accent',
          'spine',
          0.0085,
          join(
            0.006,
            band(torso, WAIST, 0.036, 0.036),
            overlap(0.004, collar(NECK_R + 0.004, 0.02, SY + 0.024, 0.16, 0.006)),
          ),
        )
        add('gold', 'spine', 0.0075, badge(torso, 0.05, WAIST, 0.045))
        add('main', 'arm', 0.0095, overlap(0.012, arm(0.034, 0.05), above(ELBOW + 0.03)))
        add('accent', 'arm', 0.0085, band(arm(0), ELBOW + 0.035, 0.014, 0.05, 0.01))
        add('white', 'arm', 0.0085, band(arm(0), HAND + 0.035, 0.035, 0.012, 0.01))
        break
      }
      // The twirl top: a pleated stage skirt, a big bow and puff sleeves.
      const hem = HIP - 0.12
      const top = WAIST + 0.005
      const R = 0.345
      const pleats =
        (r: number, bottom: number): Shape =>
        (x, y, z) => {
          const t = clamp((top - y) / (top - bottom))
          const fold = abs(cos(Math.atan2(x, z) * 8)) ** 1.4
          const at = lerp(0.17, r, t ** 0.8) + 0.075 * t * (0.5 - fold)
          return max(abs(hypot(x, z / 0.92) - at) * 0.8 - 0.014, y - top, bottom - y)
        }
      add('accent', 'hips', 0.0115, overlap(0.006, pleats(R - 0.026, hem - 0.04)))
      add('main', 'hips', 0.0105, overlap(0.006, pleats(R, hem)))
      add(
        'main',
        'spine',
        0.0105,
        overlap(
          0.012,
          grow(torso, 0.018),
          above(WAIST - 0.02),
          (x, y, z) => y - (SY + abs(x) * 0.12 + (z < 0 ? 0.02 : -0.02)),
          neckline(0.015, 0.05, 0.85, 1.3),
        ),
      )
      const z = frontOf(torso, 0, WAIST) + 0.05
      add(
        'accent',
        'spine',
        0.0085,
        join(
          0.01,
          band(torso, WAIST + 0.012, 0.024, 0.032),
          // Two loops pinched at the knot, and two ribbon ends.
          both(
            overlap(
              0.012,
              placed(
                tube([0, 0, 0], [0.095, 0, 0], 0.018, 0.058, [1, 1, 0.45]),
                [0.012, WAIST + 0.018, z],
                [0, 0.25, 0.3],
              ),
              not(ball([0.105, WAIST + 0.052, z + 0.02], [0.028, 0.02, 0.03])),
            ),
          ),
          ball([0, WAIST + 0.014, z + 0.01], [0.026, 0.028, 0.024]),
          both(
            tube(
              [0.014, WAIST, z - 0.004],
              [0.06, WAIST - 0.13, z + 0.045],
              0.012,
              0.024,
              [1, 1, 0.6],
            ),
          ),
        ),
      )
      add(
        'main',
        'arm',
        0.0095,
        ball([SX + 0.006, SY - 0.012, 0], [ARM[0] + 0.055, ARM[0] + 0.042, ARM[0] + 0.05]),
      )
      add('accent', 'arm', 0.0085, band(arm(0), SY - 0.075, 0.014, 0.018, 0.01))
      add('white', 'arm', 0.0085, band(arm(0), HAND + 0.035, 0.035, 0.012, 0.01))
      add('gold', 'spine', 0.0075, badge(torso, 0.03, SY - 0.11, 0.038))
      break
    }
    case 'tux': {
      const hem = WAIST - 0.11
      const g = 0.03
      const { cut, lapel } = jacketFront(hem + 0.07, 0.36, 0.006)
      add(
        'white',
        'spine',
        0.012,
        join(
          0.01,
          overlap(0.01, grow(torso, 0.01), above(hem + 0.02)),
          collar(0.086, 0.022, SY + 0.05, 0.1),
        ),
      )
      add(
        'main',
        'spine',
        0.0105,
        overlap(0.014, grow(torso, g), above(hem), not(cut), neckline(-0.02, 0, 0.95, 1.1)),
      )
      add(
        'dark',
        'spine',
        0.0095,
        join(
          0,
          overlap(0.007, grow(torso, g + 0.014), lapel, neckline(0.02, 0, 0.8, 1)),
          ...[0.09, 0.14].map((d) =>
            ball([0, SY - d, frontOf(torso, 0, SY - d) + 0.013], [0.01, 0.01, 0.006]),
          ),
        ),
      )
      const bow = frontOf(neck, 0, SY + 0.03) + 0.045
      add(
        'accent',
        'spine',
        0.008,
        join(
          0.008,
          both(
            tube(
              [0.012, SY + 0.025, bow],
              [0.07, SY + 0.025, bow - 0.008],
              0.014,
              0.04,
              [1, 1, 0.5],
            ),
          ),
          ball([0, SY + 0.025, bow + 0.006], [0.02, 0.022, 0.018]),
        ),
      )
      add(
        'gold',
        'spine',
        0.0075,
        both(
          ball([0.045, hem + 0.045, frontOf(torso, 0.045, hem + 0.045) + g], [0.013, 0.013, 0.008]),
        ),
      )
      // The coat's tails, split down the back.
      const tails: Shape = (x, y, z) => {
        const t = clamp((hem + 0.05 - y) / 0.36)
        const r = hypot(x, z / 0.85)
        const wide = lerp(1.35, 0.75, t)
        return max(
          abs(r - lerp(0.19, 0.25, t)) - 0.016,
          (abs(Math.atan2(x, -z)) - wide) * r,
          y - hem - 0.05,
          0.36 - y,
          t > 0.15 ? 0.01 - abs(x) : -1,
        )
      }
      add('main', 'hips', 0.0105, overlap(0.01, tails))
      add('main', 'arm', 0.01, overlap(0.01, arm(0.024, 0.02, 0.022), above(HAND + 0.05)))
      add('white', 'arm', 0.0095, cuff(0.014, HAND + 0.04, 0.026))
      break
    }
    case 'sequin': {
      // A glittering jumpsuit with flared legs.
      add(
        'main',
        'spine',
        0.0105,
        overlap(0.012, grow(torso, 0.022), above(HIP + 0.06), neckline(0.0, 0.04, 0.95, 1.3)),
      )
      const belt = band(torso, WAIST - 0.03, 0.026, 0.034)
      add('accent', 'spine', 0.0095, join(0, belt, collar(0.098, 0.02, SY + 0.03, 0.16, 0.004)))
      add('gold', 'spine', 0.0075, badge(torso, 0.046, WAIST - 0.03, 0.052))
      add('main', 'arm', 0.0095, overlap(0.012, arm(0.03, 0.07), above(SY - 0.075)))
      add('accent', 'arm', 0.0085, band(arm(0), HAND + 0.045, 0.04, 0.014, 0.01))
    }
  }

  // ---- from the waist down ----
  if (style === 'dress' && !boy) {
    add('skin', 'leg', 0.0115, leg(-0.006))
    add('main', 'hips', 0.014, overlap(0.01, grow(torso, 0.004), below(HIP + 0.09)))
    add(
      'white',
      'leg',
      0.0105,
      join(0.03, overlap(0.01, leg(0.017, 0.022, 0.024), below(KNEE - 0.02)), shoe),
    )
    add('accent', 'leg', 0.0095, band(leg(0), KNEE - 0.028, 0.017, 0.034, 0.01))
  } else {
    const cloth: Role = style === 'sequin' ? 'main' : 'pants'
    const loose = style === 'hoodie' ? 0.018 : 0.004
    const flare = style === 'sequin' && !boy ? 0.05 : 0.014 + loose
    // Boys wear the star tee with long loose shorts.
    const shorts = boy && style === 'tee'
    if (shorts) add('skin', 'leg', 0.0115, leg(-0.004))
    add(
      cloth,
      'hips',
      0.013,
      overlap(
        0.012,
        join(
          0.045,
          overlap(0.03, grow(torso, 0.012), below(HIP + 0.175)),
          both(leg(0.0135, 0.0135 + loose)),
        ),
        below(HIP + 0.165),
        above(HIP - 0.075),
      ),
    )
    add(
      cloth,
      'leg',
      0.0105,
      overlap(
        0.012,
        shorts ? leg(0.02, 0.05) : join(0.02, leg(0.012, 0.012 + loose, flare)),
        above(shorts ? KNEE - 0.03 : style === 'sequin' ? 0.075 : 0.125),
      ),
    )
    if (style !== 'sequin' && style !== 'tux' && !shorts)
      add(
        'pants',
        'leg',
        0.0095,
        overlap(
          0.01,
          tube([FOOT, 0.13, 0], [FOOT, 0.17, 0], LEG[2] + 0.026 + loose, LEG[2] + 0.026 + loose),
          (_x, y) => abs(y - 0.146) - 0.022,
        ),
      )
    // Ribbed socks above the shoes.
    if (shorts) add('white', 'leg', 0.0095, overlap(0.01, leg(0.006), below(0.215), above(0.1)))
    add(style === 'tux' ? 'dark' : 'white', 'leg', 0.0095, shoe)
    if (style !== 'tux')
      add(
        'accent',
        'leg',
        0.0075,
        join(
          0,
          ...[0, 1, 2].map((i) =>
            placed(
              box([0, 0, 0], [0.042, 0.0065, 0.012], 0.006),
              [FOOT, 0.128 - i * 0.013, 0.065 + i * 0.024],
              [0.7, 0, 0],
            ),
          ),
        ),
      )
  }
  add('sole', 'leg', 0.0095, sole)
  return { pieces, spots: {} }
}

// ---------- extras ----------
export const EXTRAS = [
  'mic',
  'tophat',
  'crown',
  'headphones',
  'bow',
  'glasses',
  'cap',
  'flower',
  'mask',
] as const

/** Things that sit on the hair are sculpted round (0, 0, 0) and placed in the browser. */
export function extraModel(id: (typeof EXTRAS)[number]): Model {
  const pieces: Piece[] = []
  const size = (r: number): [V3, V3] => [
    [-r, -r, -r],
    [r, r, r],
  ]
  const onHead: [V3, V3] = [
    [-0.66, HY - 0.36, -0.66],
    [0.66, HY + 0.64, 0.98],
  ]
  const add = (
    role: Role,
    step: number,
    shape: Shape,
    [lo, hi]: [V3, V3],
    joint: Piece['joint'] = 'head',
  ) => pieces.push({ role, joint, shape, lo, hi, step })
  const onFace = (g: number, thick: number): Shape => {
    return (x, y, z) => max(abs(headBall(x, y, z) - g) - thick, -z)
  }
  switch (id) {
    case 'mic': {
      // Held in the fist, its head pointing on past the fingers.
      const c: V3 = [0, -0.05, 0.03]
      const b: [V3, V3] = [
        [-0.12, -0.36, -0.1],
        [0.12, 0.14, 0.16],
      ]
      add(
        'dark',
        0.008,
        tube([c[0], c[1] + 0.1, c[2]], [c[0], c[1] - 0.12, c[2]], 0.022, 0.03),
        b,
        'hand',
      )
      add('accent', 0.008, ring([c[0], c[1] - 0.135, c[2]], 0.034, 0.014), b, 'hand')
      add('white', 0.008, ball([c[0], c[1] - 0.195, c[2]], [0.062, 0.066, 0.062]), b, 'hand')
      break
    }
    case 'tophat': {
      const crown: Shape = (x, y, z) => {
        const r = lerp(0.165, 0.19, clamp(y / 0.27))
        return max(hypot(x, z) - r, abs(y - 0.13) - 0.14) * 0.95
      }
      add(
        'dark',
        0.0105,
        join(
          0.02,
          overlap(0.03, crown),
          overlap(
            0.02,
            (x, y, z) => hypot(x, z) - 0.29,
            (x, y, z) => abs(y - hypot(x, z) ** 2 * 0.35) - 0.014,
          ),
        ),
        size(0.34),
      )
      add(
        'accent',
        0.0095,
        overlap(0.012, grow(crown, 0.01), (_x, y) => abs(y - 0.055) - 0.03),
        size(0.34),
      )
      break
    }
    case 'crown': {
      const wall: Shape = (x, y, z) => {
        const a = Math.atan2(x, z)
        const peak = 0.075 + 0.1 * abs(cos(a * 3.5)) ** 1.5
        return max(abs(hypot(x, z) - 0.2 - y * 0.12) - 0.013, -0.02 - y, y - peak) * 0.75
      }
      const round = (r: number, y: number, ry: number, shift = 0) =>
        [0, 1, 2, 3, 4, 5, 6].map((i) => {
          const a = ((i + shift) / 7) * 2 * PI
          return ball([sin(a) * r, y, cos(a) * r], [ry, ry, ry])
        })
      add(
        'gold',
        0.009,
        join(
          0.01,
          overlap(0.012, wall),
          ring([0, -0.012, 0], 0.2, 0.021),
          ...round(0.222, 0.185, 0.024),
        ),
        size(0.27),
      )
      add('accent', 0.008, join(0, ...round(0.216, 0.045, 0.024)), size(0.27))
      break
    }
    case 'headphones': {
      const y0 = HY - 0.12
      const R = 0.585
      const top = 0.62
      const arc: Shape = (x, y, z) => {
        const k = hypot(x / R, max(0, y - y0) / (top + 0.02))
        return max(hypot((k - 1) * R, z * 0.55) - 0.026, y0 - 0.02 - y)
      }
      const cup = (g: number, x0: number, half: number) =>
        both(
          overlap(
            0.03,
            (x, y, z) => hypot(y - y0, z) - 0.125 - g,
            (x) => abs(x - x0) - half,
          ),
        )
      add('dark', 0.011, join(0.01, arc, cup(-0.012, R - 0.045, 0.035)), onHead)
      add('accent', 0.0105, cup(0.012, R + 0.012, 0.04), onHead)
      add(
        'white',
        0.0085,
        both(
          overlap(
            0.004,
            (x, y, z) => star2d(0.07, 0.036, z, y - y0) - 0.006,
            (x) => abs(x - R - 0.052) - 0.012,
          ),
        ),
        onHead,
      )
      break
    }
    case 'bow': {
      const loop = overlap(
        0.02,
        placed(
          tube([0, 0, 0], [0.13, 0, 0], 0.03, 0.1, [1, 1, 0.75]),
          [0.015, 0.01, 0],
          [0, 0.2, 0.28],
        ),
        not(ball([0.16, 0.06, 0.05], [0.035, 0.032, 0.04])),
      )
      add(
        'accent',
        0.01,
        join(
          0.012,
          both(loop),
          ball([0, 0, 0.015], [0.042, 0.046, 0.042]),
          both(tube([0.02, -0.02, 0], [0.085, -0.15, 0.0], 0.02, 0.042, [1, 1, 0.6])),
        ),
        size(0.27),
      )
      break
    }
    case 'flower': {
      const petals = [0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * 2 * PI + 0.3
        return ball([cos(a) * 0.068, sin(a) * 0.068, 0], [0.056, 0.056, 0.026])
      })
      add('accent', 0.009, join(0.012, ...petals), size(0.16))
      add('white', 0.008, ball([0, 0, 0.02], [0.04, 0.04, 0.026]), size(0.16))
      break
    }
    case 'cap': {
      // Pulled down over the hair; hair above the rim is hidden in the browser.
      const c: V3 = [0, HY, -0.01]
      const rim: Shape = (_x, y, z) => HY + 0.15 + z * 0.12 - y
      const dome = ball(c, [0.56, 0.515, 0.565])
      const seams: Shape = (x, y, z) =>
        dome(x, y, z) + 0.006 * smoothstep(0.96, 1, abs(cos(Math.atan2(x, z) * 3)))
      add(
        'accent',
        0.0125,
        join(0.012, overlap(0.02, seams, rim), ball([0, HY + 0.515, -0.01], [0.034, 0.024, 0.034])),
        onHead,
      )
      // The peak, curving down at its sides.
      add(
        'dark',
        0.0115,
        overlap(
          0.016,
          (x, _y, z) => (hypot(x / 0.4, (z - 0.45) / 0.45) - 1) * 0.4,
          (x, y, z) => abs(y - (HY + 0.215 - (z - 0.5) * 0.3 - x * x * 0.5)) - 0.017,
          (x, _y, z) => 0.535 - hypot(x, z),
          (_x, _y, z) => 0.2 - z,
        ),
        onHead,
      )
      add(
        'white',
        0.01,
        overlap(0.008, grow(dome, 0.012), (x, y, z) =>
          max(star2d(0.1, 0.052, x, y - HY - 0.33) - 0.008, -z),
        ),
        onHead,
      )
      break
    }
    case 'glasses': {
      const frames = both(
        (x, y) => abs(star2d(0.185, 0.112, x - EYE[0] - 0.004, y - EYE[1]) - 0.008) - 0.017,
      )
      const bridge: Shape = (x, y) => max(abs(y - EYE[1] - 0.035) - 0.014, abs(x) - 0.045)
      const sides: Shape = (x, y, z) =>
        max(
          abs(grow(headBall, 0.06)(x, y, z)) - 0.012,
          abs(y - EYE[1] - 0.045) - 0.014,
          0.34 - abs(x),
          -0.05 - z,
        )
      add(
        'accent',
        0.0085,
        join(0.004, overlap(0.012, onFace(0.085, 0.015), join(0.01, frames, bridge)), sides),
        onHead,
      )
      break
    }
    case 'mask': {
      const outline: Shape = (x, y) => {
        const X = abs(x)
        const Y = y - EYE[1] - X * X * 0.7 // sweeps up at the sides
        const oval = (hypot((X - 0.17) / 0.215, Y / 0.165) - 1) * 0.165
        const middle = max(X - 0.17, abs(Y - 0.02) - 0.1)
        return -Math.log(Math.exp(-oval * 60) + Math.exp(-middle * 60)) / 60
      }
      const holes = both((x, y) => (hypot((x - EYE[0]) / 0.105, (y - EYE[1]) / 0.128) - 1) * 0.105)
      const cut = overlap(0, outline, not(holes))
      add('accent', 0.0085, overlap(0.01, onFace(0.022, 0.014), cut), onHead)
      add(
        'gold',
        0.0075,
        overlap(0.006, onFace(0.036, 0.008), (x, y, z) => abs(outline(x, y, z) + 0.012) - 0.009),
        onHead,
      )
    }
  }
  return { pieces, spots: {} }
}

/** What can put a piece in shadow: everything near it on the resting body. */
export function shadersOf(piece: Piece, model: Model): Shape {
  const group = (j: string) =>
    j === 'spine' || j === 'hips' ? 'body' : j === 'head' || j.startsWith('swing') ? 'head' : j
  const list = model.pieces.filter((p) => group(p.joint) === group(piece.joint)).map((p) => p.shape)
  if (piece.joint === 'spine') list.push(headBall)
  return (x, y, z) => {
    let d = 1e9
    for (const f of list) d = min(d, f(x, y, z))
    return d
  }
}
