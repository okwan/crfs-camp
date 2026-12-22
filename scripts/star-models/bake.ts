/**
 * Sculpts the Build-A-Star characters and saves them to public/models/stars, small enough for
 * phones (each file is about as big as a photo thumbnail).
 *
 *   pnpm bake:stars            everything (about three minutes)
 *   pnpm bake:stars hair-bob-boy   just the named files
 *
 * After changing how the star looks, also move VERSION in src/star/shotCache.ts and
 * LOOK_SINCE in src/star/pictureUrl.ts so old saved pictures are not reused.
 */
import { mkdir, writeFile } from 'node:fs/promises'

import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

import { toMesh, type Mesh } from './sdf'
import {
  EXTRAS,
  extraModel,
  HAIR,
  hairModel,
  joints,
  OUTFITS,
  outfitModel,
  shadersOf,
  type Body,
  type Model,
} from './shapes'

const OUT = 'public/models/stars'
/** Sculpted at about 2.15 units tall; the stage and the dances expect 1.48. */
const SCALE = 0.69
/** Positions are saved as whole numbers of 1/8192. */
const GRID = 8192
/** How far a simpler surface may stray from the sculpted one. */
const TOLERANCE = 0.0035

/** Fewer triangles where the surface is flat. */
function thin(m: Mesh): Mesh {
  const n = m.shade.length
  const look = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) look.set([...m.nor.subarray(i * 3, i * 3 + 3), m.shade[i]], i * 4)
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(
    m.idx,
    m.pos,
    3,
    look,
    4,
    [0.5, 0.5, 0.5, 0.6],
    null,
    0,
    TOLERANCE,
    ['ErrorAbsolute'],
  )
  const [order, count] = MeshoptEncoder.reorderMesh(idx, true, true)
  const pos = new Float32Array(count * 3)
  const nor = new Float32Array(count * 3)
  const shade = new Float32Array(count)
  order.forEach((to, from) => {
    if (to === 0xffffffff) return
    pos.set(m.pos.subarray(from * 3, from * 3 + 3), to * 3)
    nor.set(m.nor.subarray(from * 3, from * 3 + 3), to * 3)
    shade[to] = m.shade[from]
  })
  return { pos, nor, shade, idx }
}

const round4 = (v: number) => Math.round(v * SCALE * 1e4) / 1e4

/** File layout: length of the JSON header (4 bytes), the header, then each piece's data. */
function pack(model: Model) {
  const chunks: Uint8Array[] = []
  let at = 0
  const put = (u: Uint8Array) => {
    chunks.push(u)
    at += u.length
    return u.length
  }
  let tris = 0
  const pieces = model.pieces.map((p) => {
    const m = thin(
      toMesh(p.shape, p.lo, p.hi, p.step, shadersOf(p, model), p.joint === 'head' ? 0.1 : 0.055),
    )
    const count = m.shade.length
    if (!count) throw new Error(`Empty piece: ${p.role} on ${p.joint}`)
    const pos = new Int16Array(count * 4)
    const nor = new Int8Array(count * 4)
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) {
        pos[i * 4 + k] = Math.round(m.pos[i * 3 + k] * SCALE * GRID)
        nor[i * 4 + k] = Math.round(m.nor[i * 3 + k] * 127)
      }
      pos[i * 4 + 3] = Math.round(m.shade[i] * 255)
    }
    tris += m.idx.length / 3
    const start = at
    return {
      role: p.role,
      joint: p.joint,
      count,
      index: m.idx.length,
      start,
      sizes: [
        put(MeshoptEncoder.encodeVertexBuffer(new Uint8Array(pos.buffer), count, 8)),
        put(MeshoptEncoder.encodeVertexBuffer(new Uint8Array(nor.buffer), count, 4)),
        put(MeshoptEncoder.encodeIndexBuffer(new Uint8Array(m.idx.buffer), m.idx.length, 4)),
      ],
    }
  })
  const spots = Object.fromEntries(Object.entries(model.spots).map(([k, v]) => [k, v.map(round4)]))
  const text = JSON.stringify({ grid: GRID, pieces, spots })
  const head = new TextEncoder().encode(text.padEnd(Math.ceil(text.length / 4) * 4))
  const file = new Uint8Array(4 + head.length + at)
  new DataView(file.buffer).setUint32(0, head.length, true)
  file.set(head, 4)
  let o = 4 + head.length
  for (const c of chunks) {
    file.set(c, o)
    o += c.length
  }
  return { file, tris }
}

const jobs: Record<string, () => Model> = {}
for (const body of ['girl', 'boy'] as const) {
  for (const id of HAIR) jobs[`hair-${id}-${body}`] = () => hairModel(id, body)
  for (const id of OUTFITS) jobs[`outfit-${id}-${body}`] = () => outfitModel(id, body)
}
for (const id of EXTRAS) jobs[`extra-${id}`] = () => extraModel(id)

async function main() {
  await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])
  await mkdir(OUT, { recursive: true })
  const wanted = process.argv.slice(2)
  for (const name of wanted.length ? wanted : Object.keys(jobs)) {
    if (!jobs[name]) throw new Error(`No model called ${name}`)
    const { file, tris } = pack(jobs[name]())
    await writeFile(`${OUT}/${name}.bin`, file)
    console.log(name, `${tris} triangles`, `${Math.round(file.length / 1024)} KB`)
  }
  const places = (body: Body) =>
    Object.fromEntries(Object.entries(joints(body)).map(([k, v]) => [k, v.map(round4)]))
  await writeFile(
    'src/components/three/idolJoints.json',
    `${JSON.stringify({ girl: places('girl'), boy: places('boy'), scale: SCALE }, null, 2)}\n`,
  )
}

main()
