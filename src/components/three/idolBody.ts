import * as THREE from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

import { HAIR_COLOURS, OUTFIT_COLOURS, SKIN_TONES } from '@/star/options'

import type { Character, JointName, Look } from './character'
import { drawIdolFace, type Lids } from './idolFace'
import rig from './idolJoints.json'

/**
 * The star's body: a collectible-figure look, sculpted in scripts/star-models and saved in
 * public/models/stars as one small file per hair style, outfit and extra. The code rig in
 * character.ts does the posing, so every dance works with every look: its joints are lined up
 * with the figure and used as its bones.
 */

const BASE = '/models/stars/'

type V3 = [number, number, number]
type Piece = {
  role: string
  joint: string
  pos: Float32Array
  nor: Float32Array
  shade: Float32Array
  idx: Uint32Array
}
export type StarModel = { pieces: Piece[]; spots: Record<string, V3> }

const S = rig.scale
const bodyOf = (look: Look) => (look.body === 'boy' ? 'boy' : 'girl')
/** Where the joints are. Boys' shoulders are wider; everything else is the same. */
const RIGS = rig as unknown as Record<'girl' | 'boy', Record<string, V3>>
const REST = RIGS.girl
/** Head measurements, from shapes.ts. */
const HEAD_Y = 1.66 * S
const FACE_W = 0.47 * 1.15 * S
/** The top of a star's head without big hair or a hat. */
export const HEAD_TOP = 2.15 * S

/** Reads one baked file (the layout is written by scripts/star-models/bake.ts). */
export function unpackModel(file: ArrayBuffer): StarModel {
  const size = new DataView(file).getUint32(0, true)
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size))) as {
    grid: number
    spots: Record<string, V3>
    pieces: {
      role: string
      joint: string
      count: number
      index: number
      start: number
      sizes: V3
    }[]
  }
  const pieces: Piece[] = []
  for (const p of head.pieces) {
    let at = 4 + size + p.start
    const next = (n: number) => {
      const part = new Uint8Array(file, at, n)
      at += n
      return part
    }
    const a = new Uint8Array(p.count * 8)
    MeshoptDecoder.decodeVertexBuffer(a, p.count, 8, next(p.sizes[0]))
    const b = new Uint8Array(p.count * 4)
    MeshoptDecoder.decodeVertexBuffer(b, p.count, 4, next(p.sizes[1]))
    const i = new Uint8Array(p.index * 4)
    MeshoptDecoder.decodeIndexBuffer(i, p.index, 4, next(p.sizes[2]))
    const [places, facing] = [new Int16Array(a.buffer), new Int8Array(b.buffer)]
    const piece: Piece = {
      role: p.role,
      joint: p.joint,
      pos: new Float32Array(p.count * 3),
      nor: new Float32Array(p.count * 3),
      shade: new Float32Array(p.count),
      idx: new Uint32Array(i.buffer),
    }
    for (let v = 0; v < p.count; v++) {
      for (let k = 0; k < 3; k++) {
        piece.pos[v * 3 + k] = places[v * 4 + k] / head.grid
        piece.nor[v * 3 + k] = facing[v * 4 + k] / 127
      }
      piece.shade[v] = places[v * 4 + 3] / 255
    }
    // Arms and legs are saved once, for the left side.
    if (p.joint === 'arm' || p.joint === 'leg') {
      pieces.push(
        { ...piece, joint: `l-${p.joint}` },
        { ...mirrored(piece), joint: `r-${p.joint}` },
      )
    } else pieces.push(piece)
  }
  return { pieces, spots: head.spots }
}

function mirrored(p: Piece): Piece {
  const [pos, nor, idx] = [p.pos.slice(), p.nor.slice(), p.idx.slice()]
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] *= -1
    nor[i] *= -1
  }
  for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]
  return { ...p, pos, nor, idx }
}

const models = new Map<string, StarModel>()
const loads = new Map<string, Promise<void>>()

/** The files a look is made of. */
export const filesFor = (look: Look) => [
  `hair-${look.hairStyle ?? 'curly'}-${bodyOf(look)}`,
  `outfit-${look.outfitStyle ?? 'tee'}-${bodyOf(look)}`,
  ...(look.accessory && look.accessory !== 'none' ? [`extra-${look.accessory}`] : []),
]

/** True once everything this look wears has loaded. */
export const hasIdol = (look: Look) => filesFor(look).every((f) => models.has(f))

/** Loads what this look wears and isn't here yet (30 to 120 KB a file). */
export async function loadIdol(look: Look) {
  await Promise.all(
    filesFor(look).map((name) => {
      let p = loads.get(name)
      if (!p) {
        p = Promise.all([fetch(`${BASE}${name}.bin`), MeshoptDecoder.ready]).then(async ([r]) => {
          if (!r.ok) throw new Error(`Could not load ${name}`)
          models.set(name, unpackModel(await r.arrayBuffer()))
        })
        p.catch(() => loads.delete(name))
        loads.set(name, p)
      }
      return p
    }),
  )
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Which joints move a corner, and how much the second one has of it. */
function bend(joint: string, y: number): [string, string, number] {
  const side = joint[0]
  const t = 0.69
  if (joint.endsWith('-arm')) {
    const [elbow, hand] = [REST.lEl[1], REST.lHand[1]]
    return y < hand + 0.03 * t
      ? [`${side}El`, `${side}Hand`, smooth(hand + 0.03 * t, hand - 0.02 * t, y)]
      : [`${side}Sh`, `${side}El`, smooth(elbow + 0.045 * t, elbow - 0.045 * t, y)]
  }
  if (joint.endsWith('-leg')) {
    const knee = REST.lKn[1]
    return [`${side}Hip`, `${side}Kn`, smooth(knee + 0.05 * t, knee - 0.05 * t, y)]
  }
  if (joint === 'spine')
    return ['hips', 'spine', smooth(REST.hips[1] - 0.03 * t, REST.spine[1] + 0.1 * t, y)]
  return [joint, joint, 0]
}

type Paint = { base: THREE.Color; crease: THREE.Color }

/** Each material's colour, and the richer colour its creases fade to. */
function paints(look: Required<Look>): Record<string, Paint> {
  const skin = SKIN_TONES[look.skin] ?? SKIN_TONES[0]
  const main = OUTFIT_COLOURS[look.outfit] ?? OUTFIT_COLOURS[0]
  const accent = OUTFIT_COLOURS[look.accent] ?? OUTFIT_COLOURS[4]
  const dressy = look.outfitStyle === 'jacket' || look.outfitStyle === 'tux'
  const colours: Record<string, string> = {
    skin,
    hair: HAIR_COLOURS[look.hairColour] ?? HAIR_COLOURS[0],
    main,
    accent,
    white: '#fbfaf8',
    dark: '#262333',
    pants: dressy ? '#2b2942' : '#3a4f7a',
    gold: '#f4bf4f',
    sole: '#e0dbe8',
  }
  const out: Record<string, Paint> = {}
  for (const [role, c] of Object.entries(colours)) {
    const base = new THREE.Color(c)
    const crease = base.clone().multiplyScalar(0.42)
    if (role === 'skin') crease.copy(base).multiply(new THREE.Color('#c9705f'))
    else if (Math.min(base.r, base.g, base.b) > 0.6) crease.set('#a99bc4')
    out[role] = { base, crease }
  }
  return out
}

/** One repeating tile of a patterned fabric. */
function fabric(base: string, accent: string, pattern: string, sequin: boolean) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = base
  g.fillRect(0, 0, 128, 128)
  g.fillStyle = accent
  if (pattern === 'stripes') {
    g.fillRect(0, 0, 128, 30)
    g.fillRect(0, 64, 128, 30)
  } else if (pattern === 'dots') {
    for (const at of [32, 96]) {
      g.beginPath()
      g.arc(at, at, 16, 0, Math.PI * 2)
      g.fill()
    }
  } else if (pattern === 'stars') {
    for (const [x, y, r] of [
      [34, 36, 22],
      [98, 98, 17],
    ]) {
      g.beginPath()
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2
        const at = i % 2 ? r * 0.5 : r
        g.lineTo(x + Math.cos(a) * at, y + Math.sin(a) * at)
      }
      g.fill()
    }
  }
  if (sequin)
    for (let row = 0; row < 12; row++)
      for (let i = 0; i < 12; i++) {
        // A scatter of bright, plain and dark sequins that repeats without showing a grid.
        const roll = Math.abs(Math.sin(i * 12.9898 + row * 78.233) * 43758.5453) % 1
        g.fillStyle =
          roll > 0.72
            ? 'rgba(255,255,255,.8)'
            : roll > 0.4
              ? 'rgba(255,255,255,.22)'
              : 'rgba(30,10,50,.2)'
        g.beginPath()
        g.arc(((i + (row % 2) / 2) * 128) / 12, ((row + 0.5) * 128) / 12, 4.8, 0, Math.PI * 2)
        g.fill()
      }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  return t
}

/** Lays the fabric on from the front, side or top, whichever the cloth faces, so it never smears. */
function wrapFabric(mat: THREE.MeshStandardMaterial) {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;\nvarying vec3 vFacing;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvRest = position;\nvFacing = normal;',
      )
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;\nvarying vec3 vFacing;')
      .replace(
        '#include <map_fragment>',
        `vec3 at = vRest * ${(1 / 0.09).toFixed(3)};
        vec3 way = abs(vFacing);
        vec4 fromFront = texture2D(map, at.xy);
        vec4 fromSide = texture2D(map, at.zy);
        vec4 fromTop = texture2D(map, at.xz);
        diffuseColor *= way.y > 0.8 ? fromTop : (way.x > way.z ? fromSide : fromFront);`,
      )
  }
}

/** Gathers pieces into one geometry, so the whole star is only a handful of draws on a phone. */
function gather(
  pieces: Piece[],
  bones: string[],
  colour: (p: Piece, i: number, into: THREE.Color) => void,
  from: V3 = [0, 0, 0],
) {
  const corners = pieces.reduce((n, p) => n + p.shade.length, 0)
  const pos = new Float32Array(corners * 3)
  const nor = new Float32Array(corners * 3)
  const col = new Float32Array(corners * 3)
  const index = new Uint32Array(pieces.reduce((n, p) => n + p.idx.length, 0))
  const skinIndex = new Uint16Array(bones.length ? corners * 4 : 0)
  const skinWeight = new Float32Array(bones.length ? corners * 4 : 0)
  const c = new THREE.Color()
  let v = 0
  let t = 0
  for (const p of pieces) {
    pos.set(p.pos, v * 3)
    nor.set(p.nor, v * 3)
    for (let i = 0; i < p.idx.length; i++) index[t + i] = p.idx[i] + v
    for (let i = 0; i < p.shade.length; i++) {
      const w = v + i
      colour(p, i, c)
      c.toArray(col, w * 3)
      for (let k = 0; k < 3; k++) pos[w * 3 + k] -= from[k]
      if (!bones.length) continue
      const [a, b, share] = bend(p.joint, p.pos[i * 3 + 1])
      skinIndex[w * 4] = bones.indexOf(a)
      skinIndex[w * 4 + 1] = bones.indexOf(b)
      skinWeight[w * 4] = 1 - share
      skinWeight[w * 4 + 1] = share
    }
    v += p.shade.length
    t += p.idx.length
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  if (bones.length) {
    g.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4))
    g.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4))
  }
  g.setIndex(new THREE.BufferAttribute(index, 1))
  return g
}

/** Tucks the hair under a cap or top hat: presses it flat and drops what is inside a cap. */
function underHat(p: Piece, hat: string, seatTop: number): Piece {
  if (p.role === 'face' || p.joint !== 'head') return p
  const pos = p.pos.slice()
  const hidden = new Uint8Array(p.shade.length)
  for (let i = 0; i < hidden.length; i++) {
    const [x, y, z] = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]
    if (hat === 'cap') {
      const rim = HEAD_Y + 0.15 * S + z * 0.12
      const far = Math.hypot(x, y - HEAD_Y, z)
      const limit = 0.535 * S + Math.max(0, rim - y) * 1.1
      if (far > limit) {
        const k = limit / far
        pos[i * 3] = x * k
        pos[i * 3 + 1] = HEAD_Y + (y - HEAD_Y) * k
        pos[i * 3 + 2] = z * k
      }
      hidden[i] = y > rim + 0.04 * S ? 1 : 0
    } else pos[i * 3 + 1] = Math.min(y, seatTop)
  }
  const idx: number[] = []
  for (let i = 0; i < p.idx.length; i += 3) {
    const [a, b, c] = [p.idx[i], p.idx[i + 1], p.idx[i + 2]]
    if (!(hidden[a] && hidden[b] && hidden[c])) idx.push(a, b, c)
  }
  return { ...p, pos, idx: new Uint32Array(idx) }
}

/** Sits an extra on this hair. */
function seat(mesh: THREE.Object3D, id: string, spots: StarModel['spots']) {
  const place = (p: V3) => mesh.position.set(p[0], p[1], p[2])
  const head = REST.head
  switch (id) {
    case 'tophat':
      place(spots.top)
      mesh.scale.setScalar(1.25)
      mesh.position.y -= 0.025
      mesh.position.x += 0.03
      mesh.position.z = -0.02 * S
      mesh.rotation.set(0.04, 0, -0.12)
      break
    case 'crown':
      place(spots.top)
      mesh.scale.setScalar(1.2)
      mesh.position.y -= 0.01
      mesh.rotation.x = 0.05
      break
    case 'bow':
    case 'flower': {
      // Lying on the hair, facing straight out from the head.
      const out = new THREE.Vector3(...spots[id]).sub(new THREE.Vector3(0, HEAD_Y, 0)).normalize()
      place(spots[id])
      mesh.position.addScaledVector(out, 0.02)
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), out)
      if (id === 'bow') mesh.rotateZ(-0.35)
      mesh.scale.setScalar(1.25)
      break
    }
    case 'headphones': {
      // Wider and taller for big hair, growing from the ears.
      const ears = HEAD_Y - 0.12 * S
      const tall = Math.max(1, (spots.top[1] + 0.03 * S - ears) / (0.62 * S))
      mesh.scale.set(Math.max(1, spots.wide[0] / (0.555 * S)), tall, 1)
      mesh.position.set(head[0], head[1] + (ears - head[1]) * (1 - tall), head[2])
      break
    }
    default:
      place(head)
  }
  mesh.position.sub(new THREE.Vector3(...head))
}

/** Puts the figure on a bodyless code character and lines the joints up with it. */
export function wearIdol(c: Character, look: Required<Look>) {
  const [hair, outfit, extra] = filesFor(look).map((f) => models.get(f)!)
  const own = RIGS[bodyOf(look)]
  const j = c.joints
  const put = (name: JointName, at: V3, parent: V3 = [0, 0, 0]) =>
    j[name].position.set(at[0] - parent[0], at[1] - parent[1], at[2] - parent[2])
  const flip = (p: V3): V3 => [-p[0], p[1], p[2]]
  put('center', REST.center)
  put('hips', REST.hips, REST.center)
  put('spine', REST.spine, REST.hips)
  c.neck.position.set(0, 0, 0)
  put('head', REST.head, REST.spine)
  for (const s of ['l', 'r'] as const) {
    const at = (n: string) => (s === 'l' ? own[`l${n}`] : flip(own[`l${n}`]))
    put(`${s}Sh`, at('Sh'), REST.spine)
    put(`${s}El`, at('El'), at('Sh'))
    put(`${s}Hand`, at('Hand'), at('El'))
    put(`${s}Hip`, at('Hip'), REST.hips)
    put(`${s}Kn`, at('Kn'), at('Hip'))
  }
  c.centerY = REST.center[1]

  const bones: Record<string, THREE.Object3D> = { ...j }
  for (const [name, at] of Object.entries(hair.spots)) {
    if (!name.startsWith('swing')) continue
    const g = new THREE.Group()
    g.position.set(...at).sub(new THREE.Vector3(...REST.head))
    j.head.add(g)
    bones[name] = g
    c.parts.sways.push(g)
  }
  for (const o of Object.values(bones)) if (o !== j.center) o.rotation.set(0, 0, 0)
  j.center.rotation.set(0, 0, 0)
  c.root.updateMatrixWorld(true)
  const names = Object.keys(bones)
  // A skeleton only needs each bone's place in the world, which the rig's groups have.
  const skeleton = new THREE.Skeleton(names.map((n) => bones[n]) as THREE.Bone[])

  const hat = look.accessory === 'cap' || look.accessory === 'tophat'
  const worn = [
    ...hair.pieces.map((p) => (hat ? underHat(p, look.accessory, hair.spots.top[1]) : p)),
    ...outfit.pieces,
  ]
  const colours = paints(look)
  const sequin = look.outfitStyle === 'sequin'
  const patterned = sequin || look.pattern !== 'plain'
  const colour = (p: Piece, i: number, into: THREE.Color) => {
    const open = Math.min(1, p.shade[i] * 1.12)
    if (p.role === 'face') {
      const front = p.pos[i * 3 + 2] > 0.22 * S
      return void into.set('#ffffff').lerp(SKIN_CREASE, (1 - open) * (front ? 0.55 : 0.8))
    }
    const { base, crease } = colours[p.role]
    into.copy(crease).lerp(base, open)
    // The fabric picture already has the colour, so only its shading is painted on.
    if (patterned && p.role === 'main') {
      const k = (into.r + into.g + into.b) / (base.r + base.g + base.b || 1)
      into.setRGB(k, k, k)
    }
  }
  const made: THREE.Material[] = []
  const pictures: THREE.Texture[] = []
  const dress = (pieces: Piece[], mat: THREE.MeshStandardMaterial) => {
    made.push(mat)
    if (!pieces.length) return
    const m = new THREE.SkinnedMesh(gather(pieces, names, colour), mat)
    m.bind(skeleton, new THREE.Matrix4())
    m.frustumCulled = false // it dances well outside its resting shape
    c.root.add(m)
  }
  const plain = (extraLook: THREE.MeshStandardMaterialParameters) =>
    new THREE.MeshStandardMaterial({ vertexColors: true, ...extraLook })

  const glossy = (p: Piece) => p.role === 'hair' || p.role === 'gold'
  const cloth = (p: Piece) => patterned && p.role === 'main'
  dress(worn.filter(glossy), plain({ roughness: 0.45, envMapIntensity: 0.6 }))
  dress(
    worn.filter((p) => p.role !== 'face' && !glossy(p) && !cloth(p)),
    plain({ roughness: 0.58 }),
  )
  if (patterned) {
    const map = fabric(
      OUTFIT_COLOURS[look.outfit] ?? OUTFIT_COLOURS[0],
      OUTFIT_COLOURS[look.accent] ?? OUTFIT_COLOURS[4],
      look.pattern,
      sequin,
    )
    pictures.push(map)
    const mat = plain({ map, roughness: sequin ? 0.3 : 0.62, metalness: sequin ? 0.25 : 0 })
    if (sequin) mat.emissive.set(OUTFIT_COLOURS[look.outfit] ?? OUTFIT_COLOURS[0])
    if (sequin) mat.emissiveIntensity = 0.12
    wrapFabric(mat)
    dress(worn.filter(cloth), mat)
    c.parts.outfitMat = mat
  }

  // ---- the face: a picture wrapped over the front of the head, one per kind of blink ----
  const faces = new Map<Lids, THREE.Texture>()
  const faceFor = (lids: Lids) => {
    let t = faces.get(lids)
    if (!t) {
      t = new THREE.CanvasTexture(drawIdolFace(look, lids))
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 4
      faces.set(lids, t)
      pictures.push(t)
    }
    return t
  }
  const skin = plain({ map: faceFor('open'), roughness: 0.8 })
  dress(
    worn.filter((p) => p.role === 'face'),
    skin,
  )
  const face = c.root.children.at(-1) as THREE.SkinnedMesh
  const at = face.geometry.attributes.position
  const uv = new Float32Array(at.count * 2)
  for (let i = 0; i < at.count; i++) {
    const front = at.getZ(i) > -0.02
    uv[i * 2] = front ? (at.getX(i) / FACE_W + 1) / 2 : 0.01
    uv[i * 2 + 1] = front ? ((at.getY(i) - HEAD_Y) / FACE_W + 1) / 2 : 0.99
  }
  face.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  c.setLids = (lids) => {
    skin.map = faceFor(lids)
  }

  // ---- the extra ----
  for (const o of c.parts.extra) o.removeFromParent()
  c.parts.extra.length = 0
  if (extra) {
    const held = look.accessory === 'mic'
    const onHair = !held && !['cap', 'glasses', 'mask', 'headphones'].includes(look.accessory)
    // Extras that sit on the hair or in the hand are saved round their own middle.
    const own = held || onHair
    const mat = plain({ roughness: 0.42 })
    made.push(mat)
    const m = new THREE.Mesh(gather(extra.pieces, [], colour, own ? undefined : REST.head), mat)
    if (held) j.rHand.add(m)
    else {
      seat(m, look.accessory, hair.spots)
      j.head.add(m)
    }
    c.parts.extra.push(m)
  }

  let top = 0
  for (const p of hair.pieces)
    for (let i = 1; i < p.pos.length; i += 3) top = Math.max(top, p.pos[i])
  c.hairTop = top

  const dispose = c.dispose
  c.dispose = () => {
    dispose()
    skeleton.dispose()
    made.forEach((m) => m.dispose())
    pictures.forEach((t) => t.dispose())
  }
  return c
}

const SKIN_CREASE = new THREE.Color('#c98a7c')
