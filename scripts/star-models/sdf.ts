/**
 * A tiny sculpting kit. A shape is a function that says how far a point is from its surface
 * (negative inside), so soft joins, cuts and hair grooves are one-line sums. `toMesh` turns
 * a shape into triangles. Used only by bake.ts, never in the browser.
 */
export type Shape = (x: number, y: number, z: number) => number
export type V3 = [number, number, number]
/** A point on a lock of hair: place and thickness. */
export type P4 = [number, number, number, number]

const { min, max, abs, hypot, sqrt } = Math

export const clamp = (v: number, a = 0, b = 1) => min(b, max(a, v))
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

const softMin = (a: number, b: number, k: number) => {
  if (k <= 0) return min(a, b)
  const h = max(k - abs(a - b), 0) / k
  return min(a, b) - h * h * k * 0.25
}

/** Joins shapes; `k` is how softly they melt together. */
export const join =
  (k: number, ...list: Shape[]): Shape =>
  (x, y, z) => {
    let d = list[0](x, y, z)
    for (let i = 1; i < list.length; i++) d = softMin(d, list[i](x, y, z), k)
    return d
  }
/** Keeps only where all the shapes overlap; `k` rounds the cut edge. */
export const overlap =
  (k: number, ...list: Shape[]): Shape =>
  (x, y, z) => {
    let d = list[0](x, y, z)
    for (let i = 1; i < list.length; i++) d = -softMin(-d, -list[i](x, y, z), k)
    return d
  }
export const not =
  (f: Shape): Shape =>
  (x, y, z) =>
    -f(x, y, z)
/** The shape grown by `o` all round. */
export const grow =
  (f: Shape, o: number): Shape =>
  (x, y, z) =>
    f(x, y, z) - o
/** The same shape on both sides of the body. */
export const both =
  (f: Shape): Shape =>
  (x, y, z) =>
    f(abs(x), y, z)
export const below =
  (at: number): Shape =>
  (_x, y) =>
    y - at
export const above =
  (at: number): Shape =>
  (_x, y) =>
    at - y

export const ball =
  (c: V3, r: V3): Shape =>
  (x, y, z) => {
    const X = x - c[0]
    const Y = y - c[1]
    const Z = z - c[2]
    const k0 = hypot(X / r[0], Y / r[1], Z / r[2])
    const k1 = hypot(X / r[0] ** 2, Y / r[1] ** 2, Z / r[2] ** 2)
    return k1 < 1e-6 ? -min(...r) : (k0 * (k0 - 1)) / k1
  }

/** A limb: a tapered tube with round ends. `squash` flattens it along an axis. */
export const tube = (a: V3, b: V3, r1: number, r2: number, squash: V3 = [1, 1, 1]): Shape => {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const len = dx * dx + dy * dy + dz * dz || 1e-9
  const m = min(...squash)
  return (x, y, z) => {
    const X = x - a[0]
    const Y = y - a[1]
    const Z = z - a[2]
    const t = clamp((X * dx + Y * dy + Z * dz) / len)
    const d = hypot((X - dx * t) / squash[0], (Y - dy * t) / squash[1], (Z - dz * t) / squash[2])
    return (d - lerp(r1, r2, t)) * m
  }
}

export const box =
  (c: V3, half: V3, round: number): Shape =>
  (x, y, z) => {
    const X = abs(x - c[0]) - half[0] + round
    const Y = abs(y - c[1]) - half[1] + round
    const Z = abs(z - c[2]) - half[2] + round
    return hypot(max(X, 0), max(Y, 0), max(Z, 0)) + min(max(X, Y, Z), 0) - round
  }

/** A ring lying flat. */
export const ring =
  (c: V3, R: number, r: number, squash: V3 = [1, 1, 1]): Shape =>
  (x, y, z) => {
    const X = (x - c[0]) / squash[0]
    const Y = (y - c[1]) / squash[1]
    const Z = (z - c[2]) / squash[2]
    return (hypot(hypot(X, Z) - R, Y) - r) * min(...squash)
  }

/** The shape built at the origin, turned (z, then y, then x) and moved to `c`. */
export const placed = (f: Shape, c: V3, turn: V3 = [0, 0, 0]): Shape => {
  const [cx, sx] = [Math.cos(turn[0]), Math.sin(turn[0])]
  const [cy, sy] = [Math.cos(turn[1]), Math.sin(turn[1])]
  const [cz, sz] = [Math.cos(turn[2]), Math.sin(turn[2])]
  return (x, y, z) => {
    let X = x - c[0]
    let Y = y - c[1]
    let Z = z - c[2]
    ;[X, Y] = [X * cz + Y * sz, -X * sz + Y * cz]
    ;[X, Z] = [X * cy - Z * sy, X * sy + Z * cy]
    ;[Y, Z] = [Y * cx + Z * sx, -Y * sx + Z * cx]
    return f(X, Y, Z)
  }
}

/** A flat five-point star, seen from the front: how far (x, y) is from its edge. */
export const star2d = (outer: number, inner: number, x: number, y: number) => {
  const s = Math.PI / 5
  const a = abs((((Math.atan2(x, y) % (2 * s)) + 3 * s) % (2 * s)) - s)
  const r = hypot(x, y)
  const px = r * Math.sin(a)
  const py = r * Math.cos(a)
  const ex = inner * Math.sin(s)
  const ey = inner * Math.cos(s) - outer
  const t = clamp((px * ex + (py - outer) * ey) / (ex * ex + ey * ey))
  const d = hypot(px - ex * t, py - outer - ey * t)
  return ex * (py - outer) - ey * px > 0 ? d : -d
}

/** A lock of hair through these points. Skipped cheaply when far away. */
export const lock = (p: P4[]): Shape => {
  const mid = [0, 1, 2].map((i) => p.reduce((s, q) => s + q[i], 0) / p.length)
  const reach = max(...p.map((q) => hypot(q[0] - mid[0], q[1] - mid[1], q[2] - mid[2]) + q[3]))
  return (x, y, z) => {
    const far = hypot(x - mid[0], y - mid[1], z - mid[2]) - reach
    if (far > 0.15) return far
    let d = 1e9
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1]
      const b = p[i]
      const bx = b[0] - a[0]
      const by = b[1] - a[1]
      const bz = b[2] - a[2]
      const X = x - a[0]
      const Y = y - a[1]
      const Z = z - a[2]
      const t = clamp((X * bx + Y * by + Z * bz) / (bx * bx + by * by + bz * bz + 1e-9))
      const e =
        sqrt((X - bx * t) ** 2 + (Y - by * t) ** 2 + (Z - bz * t) ** 2) - lerp(a[3], b[3], t)
      if (e < d) d = e
    }
    return d
  }
}

export type Mesh = {
  pos: Float32Array
  nor: Float32Array
  /** 0..1 per corner: how open to the light it is (creases are dark). */
  shade: Float32Array
  idx: Uint32Array
}

/**
 * Triangles for a shape inside the box lo..hi, about `step` apart (surface nets). Corners are
 * pulled exactly onto the surface. `solid` is everything that can shade it.
 */
export function toMesh(f: Shape, lo: V3, hi: V3, step: number, solid: Shape, reach: number): Mesh {
  const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / step) + 2)
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k)
  const grid = new Float32Array(nx * ny * nz)
  // Measure in coarse blocks first; only blocks near the surface are measured point by point.
  const B = 5
  for (let k = 0; k < nz; k += B)
    for (let j = 0; j < ny; j += B)
      for (let i = 0; i < nx; i += B) {
        const c = (B - 1) / 2
        const d = f(lo[0] + (i + c) * step, lo[1] + (j + c) * step, lo[2] + (k + c) * step)
        const near = abs(d) < B * step * 1.9
        for (let w = k; w < min(nz, k + B); w++)
          for (let v = j; v < min(ny, j + B); v++)
            for (let u = i; u < min(nx, i + B); u++)
              grid[id(u, v, w)] = near ? f(lo[0] + u * step, lo[1] + v * step, lo[2] + w * step) : d
      }
  const cell = new Int32Array(grid.length).fill(-1)
  const points: number[] = []
  const v = new Array<number>(8)
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let mask = 0
        for (let q = 0; q < 8; q++) {
          v[q] = grid[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]
          if (v[q] < 0) mask |= 1 << q
        }
        if (mask === 0 || mask === 255) continue
        let [X, Y, Z, n] = [0, 0, 0, 0]
        for (let a = 0; a < 8; a++)
          for (const s of [1, 2, 4]) {
            const b = a | s
            if (b === a || v[a] < 0 === v[b] < 0) continue
            const t = v[a] / (v[a] - v[b])
            X += (a & 1) + (s === 1 ? t : 0)
            Y += ((a >> 1) & 1) + (s === 2 ? t : 0)
            Z += (a >> 2) + (s === 4 ? t : 0)
            n++
          }
        cell[id(i, j, k)] = points.length / 3
        points.push(
          lo[0] + (i + X / n) * step,
          lo[1] + (j + Y / n) * step,
          lo[2] + (k + Z / n) * step,
        )
      }
  const tris: number[] = []
  const quad = (a: number, b: number, c: number, d: number, out: boolean) => {
    if (min(a, b, c, d) < 0) return
    if (out) tris.push(a, b, c, a, c, d)
    else tris.push(a, c, b, a, d, c)
  }
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const a = grid[id(i, j, k)] < 0
        const c = (di: number, dj: number, dk: number) => cell[id(i - di, j - dj, k - dk)]
        if (a !== grid[id(i + 1, j, k)] < 0) quad(c(0, 1, 1), c(0, 0, 1), c(0, 0, 0), c(0, 1, 0), a)
        if (a !== grid[id(i, j + 1, k)] < 0) quad(c(1, 0, 1), c(1, 0, 0), c(0, 0, 0), c(0, 0, 1), a)
        if (a !== grid[id(i, j, k + 1)] < 0) quad(c(1, 1, 0), c(0, 1, 0), c(0, 0, 0), c(1, 0, 0), a)
      }

  const count = points.length / 3
  const pos = new Float32Array(points)
  const nor = new Float32Array(points.length)
  const shade = new Float32Array(count)
  const e = step * 0.35
  const facing = (x: number, y: number, z: number): V3 => {
    const a = f(x + e, y, z) - f(x - e, y, z)
    const b = f(x, y + e, z) - f(x, y - e, z)
    const c = f(x, y, z + e) - f(x, y, z - e)
    const l = hypot(a, b, c) || 1
    return [a / l, b / l, c / l]
  }
  for (let q = 0; q < count; q++) {
    let [x, y, z] = [pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2]]
    let n = facing(x, y, z)
    for (let s = 0; s < 2; s++) {
      const d = clamp(f(x, y, z), -step * 0.5, step * 0.5)
      x -= n[0] * d
      y -= n[1] * d
      z -= n[2] * d
      n = facing(x, y, z)
    }
    pos.set([x, y, z], q * 3)
    nor.set(n, q * 3)
    let open = 0
    for (const [t, w] of [
      [0.35, 0.45],
      [1, 0.35],
      [2.4, 0.2],
    ]) {
      const r = reach * t
      open += w * clamp(solid(x + n[0] * r, y + n[1] * r, z + n[2] * r) / r)
    }
    shade[q] = open
  }
  return { pos, nor, shade, idx: new Uint32Array(tris) }
}
