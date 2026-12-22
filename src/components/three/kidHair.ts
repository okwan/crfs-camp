import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * Hair for the kid characters. The pack only draws a few hair styles, so each of ours starts
 * from the pack's plain cap of hair and adds chunky pieces built here, in the same blocky
 * shapes, so every style on the list looks different.
 *
 * Every head in the pack is the same box, so these are its measurements in model units
 * (y up from the floor, +z out of the face).
 */
const HEAD = { half: 0.17, chin: 0.343, top: 0.671, front: 0.16, back: -0.172, mid: 0.507 }

/** The middle of the head box, where the code star's skull (and so its hats) is centred. */
export const HEAD_MID = new THREE.Vector3(0, HEAD.mid, -0.002)
export const HEAD_HALF = HEAD.half

/** Styles the pack draws well by itself; the rest have their buns and tails taken off first. */
const PACK_STYLES: Record<'girl' | 'boy', string[]> = {
  girl: ['bun', 'pigtails'],
  boy: ['spiky', 'short'],
}

/** Joined-up pieces of a mesh: for each vertex, the number of the piece it belongs to. */
export function piecesOf(geo: THREE.BufferGeometry) {
  const p = geo.attributes.position
  const index = geo.index
  const spot = new Map<string, number>()
  const parent: number[] = []
  const own: number[] = []
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`
    let id = spot.get(key)
    if (id === undefined) {
      id = parent.length
      spot.set(key, id)
      parent.push(id)
    }
    own.push(id)
  }
  const find = (x: number): number => {
    while (parent[x] !== x) x = parent[x] = parent[parent[x]]
    return x
  }
  const at = (n: number) => own[index ? index.getX(n) : n]
  const count = index ? index.count : p.count
  for (let i = 0; i < count; i += 3) {
    parent[find(at(i))] = find(at(i + 1))
    parent[find(at(i + 1))] = find(at(i + 2))
  }
  return own.map(find)
}

/** What each piece of a head is. */
export type HeadPart = 'face' | 'ear' | 'hair' | 'band' | 'other'

/** Sorts a head's pieces by their size and place; returns each vertex's part. */
export function headParts(geo: THREE.BufferGeometry): HeadPart[] {
  const pieces = piecesOf(geo)
  const p = geo.attributes.position
  const boxes = new Map<number, THREE.Box3>()
  const v = new THREE.Vector3()
  pieces.forEach((id, i) => {
    let b = boxes.get(id)
    if (!b) boxes.set(id, (b = new THREE.Box3()))
    b.expandByPoint(v.fromBufferAttribute(p, i))
  })
  const kinds = new Map<number, HeadPart>()
  for (const [id, b] of boxes) {
    const s = b.getSize(v)
    if (Math.abs(b.max.x - 0.16) < 0.004 && Math.abs(b.min.y - HEAD.chin) < 0.004 && s.y > 0.3) kinds.set(id, 'face')
    else if (s.x < 0.08 && s.y > 0.08 && s.y < 0.11 && b.max.y < 0.52) kinds.set(id, 'ear')
    else if (s.x > 0.35 && s.x < 0.4 && s.z < 0.12) kinds.set(id, 'band')
    else if (s.z > 0.13) kinds.set(id, b.min.y < 0.42 && s.x > 0.33 ? 'hair' : 'other')
    else kinds.set(id, 'other')
  }
  return pieces.map((id) => kinds.get(id)!)
}

/** Takes the pack's own bun, tail and earrings off a head, leaving the plain cap of hair. */
export function trimHead(geo: THREE.BufferGeometry, body: 'girl' | 'boy', style: string) {
  if (PACK_STYLES[body].includes(style) || !geo.index) return
  const parts = headParts(geo)
  const p = geo.attributes.position
  const drop = (i: number) => {
    if (parts[i] !== 'other') return false
    // Eyes and mouth sit on the front of the face and are handled with the rest of the face.
    return p.getZ(i) < HEAD.front - 0.001
  }
  const keep: number[] = []
  for (let i = 0; i < geo.index.count; i += 3) {
    const t = [geo.index.getX(i), geo.index.getX(i + 1), geo.index.getX(i + 2)]
    if (!t.every(drop)) keep.push(...t)
  }
  geo.setIndex(keep)
}

type V3 = [number, number, number]

/** A chunky lock of hair: a rounded block, leaning by `turn`. */
function lock(size: V3, pos: V3, turn: V3 = [0, 0, 0], round = 0.35) {
  const g = new RoundedBoxGeometry(...size, 2, Math.min(...size) * round)
  g.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(...pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),
      new THREE.Vector3(1, 1, 1),
    ),
  )
  return g
}

const curl = (r: number, pos: V3) => {
  const g = new THREE.IcosahedronGeometry(r, 1)
  g.translate(...pos)
  return g
}

/** A tail hanging from a hair tie: it swells and then tapers. `pivot` is the tie. */
function tail(pivot: V3, lean: number, back: number, long: number) {
  // Its outline from the tip up: a point, a full middle, and a gathered top.
  const shape: [number, number][] = [
    [0, 1],
    [0.028, 0.95],
    [0.055, 0.78],
    [0.068, 0.55],
    [0.064, 0.32],
    [0.045, 0.12],
    [0.03, 0],
  ]
  const outline = new THREE.SplineCurve(shape.map(([r, y]) => new THREE.Vector2(r, -y * long)))
  const hair: THREE.BufferGeometry[] = [new THREE.LatheGeometry(outline.getPoints(14), 12)]
  const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(back, 0, lean))
  const tie = new THREE.TorusGeometry(0.045, 0.018, 8, 16)
  tie.rotateX(Math.PI / 2)
  for (const g of [...hair, tie]) g.applyMatrix4(turn)
  return { pivot, hair, tie: [tie] }
}

/** Small round curls all over the cap of hair, clear of the face. */
function curls(r: number, out: number, low: number) {
  const list: THREE.BufferGeometry[] = []
  const n = 46
  for (let i = 0; i < n; i++) {
    // Evenly spread directions, pushed out onto the head's box shape.
    const y = 1 - (i / (n - 1)) * 1.35
    const a = i * 2.39996
    const s = Math.sqrt(Math.max(0, 1 - y * y))
    const d = new THREE.Vector3(Math.cos(a) * s, y, Math.sin(a) * s)
    const k = 1 / Math.max(Math.abs(d.x), Math.abs(d.y), Math.abs(d.z))
    const reach = THREE.MathUtils.lerp(1, k, 0.62) * (HEAD.half + out)
    const pos: V3 = [d.x * reach, HEAD.mid + d.y * reach, d.z * reach - 0.004]
    if (pos[1] < low) continue
    // Keep the eyes, cheeks and ears clear.
    if (pos[2] > 0.06 && pos[1] < 0.6) continue
    if (pos[1] < 0.54 && pos[2] > -0.1) continue
    list.push(curl(r * (0.9 + ((i * 7) % 5) * 0.06), pos))
  }
  return list
}

type Piece = {
  /** Where it swings from. Fixed pieces have none. */
  pivot?: V3
  hair: THREE.BufferGeometry[]
  tie?: THREE.BufferGeometry[]
}

function piecesFor(body: 'girl' | 'boy', style: string): Piece[] {
  if (PACK_STYLES[body].includes(style)) return []
  const sidePanels = (bottom: number, thick = 0.05) =>
    [1, -1].map((s) => {
      const top = 0.64
      return lock([thick, top - bottom, 0.15], [s * 0.178, (top + bottom) / 2, -0.095], [0, 0, s * 0.03])
    })
  switch (style) {
    case 'bob':
      // Cut straight at the chin, with the sides swinging forward past the ears.
      return [
        {
          hair: [
            ...[1, -1].map((s) => lock([0.075, 0.33, 0.27], [s * 0.2, 0.5, -0.045], [0, 0, s * 0.07])),
            lock([0.42, 0.33, 0.09], [0, 0.5, -0.165]),
          ],
        },
      ]
    case 'long':
      // Down the back past the shoulders, with a lock in front of each one.
      return [
        {
          hair: [
            ...sidePanels(0.3, 0.06),
            lock([0.4, 0.5, 0.075], [0, 0.41, -0.185]),
            ...[1, -1].map((s) => lock([0.062, 0.4, 0.075], [s * 0.198, 0.42, 0.055], [0, 0, s * 0.05], 0.45)),
          ],
        },
      ]
    case 'ponytail':
      // High and to one side, so it shows from the front too.
      return [tail([0.185, 0.675, -0.07], 0.42, 0.12, 0.42)]
    case 'pigtails':
      return [tail([0.18, 0.6, -0.06], 0.55, 0, 0.27), tail([-0.18, 0.6, -0.06], -0.55, 0, 0.27)]
    case 'bun':
      return [
        {
          hair: [curl(0.085, [0, 0.74, -0.06])],
          tie: [new THREE.TorusGeometry(0.055, 0.018, 8, 20).rotateX(Math.PI / 2).translate(0, 0.678, -0.06) as THREE.BufferGeometry],
        },
      ]
    case 'spiky': {
      const hair: THREE.BufferGeometry[] = []
      for (const [row, z] of [0.1, 0, -0.1].entries())
        for (const x of row === 1 ? [-0.13, -0.045, 0.045, 0.13] : [-0.1, 0, 0.1]) {
          const g = new THREE.ConeGeometry(0.058, 0.17, 6)
          g.rotateZ(-x * 3.4)
          g.rotateX(z * 2.4)
          g.translate(x * 1.12, 0.725 - Math.abs(x) * 0.22, z)
          hair.push(g)
        }
      return [{ hair }]
    }
    case 'curly':
      return [{ hair: curls(0.052, 0.012, 0.42) }]
    case 'afro':
      return [{ hair: curls(0.092, 0.058, 0.43) }]
    default:
      return []
  }
}

/** One mesh from many pieces, so extra hair costs a phone one more draw, not forty. */
function merged(list: THREE.BufferGeometry[]) {
  const flat = list.map((g) => {
    const f = g.index ? g.toNonIndexed() : g
    if (f !== g) g.dispose()
    return f
  })
  const one = mergeGeometries(flat)
  flat.forEach((g) => g.dispose())
  return one
}

/**
 * Adds a style's own pieces to the head bone. `origin` is the bone's place in model units.
 * Returns the parts that swing, and all the meshes (so hats can be seated on top of them).
 */
export function growHair(
  bone: THREE.Object3D,
  origin: THREE.Vector3,
  body: 'girl' | 'boy',
  style: string,
  hairMat: THREE.Material,
  tieMat: THREE.Material,
) {
  const sways: THREE.Object3D[] = []
  const meshes: THREE.Mesh[] = []
  for (const piece of piecesFor(body, style)) {
    const group = new THREE.Group()
    group.position.set(...(piece.pivot ?? [0, 0, 0])).sub(origin)
    const hair = new THREE.Mesh(merged(piece.hair), hairMat)
    group.add(hair)
    meshes.push(hair)
    if (piece.tie) group.add(new THREE.Mesh(merged(piece.tie), tieMat))
    bone.add(group)
    if (piece.pivot) sways.push(group)
  }
  return { sways, meshes }
}
