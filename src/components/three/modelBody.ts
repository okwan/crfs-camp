import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'

import { HAIR_COLOURS, SKIN_TONES } from '@/star/options'

import type { Character, Look } from './character'

/**
 * A sculpted, rigged body (Quaternius "Universal Base Characters", CC0) that the star wears
 * instead of the code-built body. The code rig still does the posing and dancing; every
 * frame its joint rotations are copied onto the model's skeleton, and hats, the mic and
 * effects stay on the code rig, which is lined up with the model's bones.
 */

const BASE = '/models/ubc/'
const BODY = 'Superhero_Female_FullBody'
/** Our hair styles that the pack has a sculpted version of. Others use the code hair on a buzz cut. */
const MODEL_HAIR: Record<string, string> = {
  short: 'Hair_SimpleParted',
  long: 'Hair_Long',
  bob: 'Hair_Long',
  bun: 'Hair_Buns',
}
const BASE_HAIR = 'Hair_Buzzed'
const HAIR_FILES = ['Hair_SimpleParted', 'Hair_Long', 'Hair_Buns', 'Hair_Buzzed']

/** Model metres to star units. */
const K = 1.28
/** A slightly bigger head reads younger and more like a game character. */
const HEAD_SCALE = 1.12
const PANTS = '#2f4566'
/** Sole colours by accent colour index: the outfit palette, a little brighter. */
const SOLE: Record<number, string> = {
  0: '#3fa9cc',
  1: '#3fa9cc',
  2: '#e8a2ae',
  3: '#65bc7b',
  4: '#fec96b',
  5: '#9b7cf0',
  6: '#ff6a4d',
  7: '#fec96b',
  8: '#fec96b',
}

export type BodyAssets = { body: GLTF; hair: Record<string, GLTF> }

let loading: Promise<BodyAssets> | null = null
let skinDetail: THREE.Texture | null = null
const skinDetailMap = () => {
  if (!skinDetail) {
    skinDetail = new THREE.TextureLoader().load(`${BASE}T_Skin_Detail.jpg`)
    skinDetail.colorSpace = THREE.SRGBColorSpace
    skinDetail.flipY = false
  }
  return skinDetail
}

export function loadBodyAssets(): Promise<BodyAssets> {
  if (loading) return loading
  const loader = new GLTFLoader()
  const get = (name: string) => loader.loadAsync(`${BASE}${name}.gltf`)
  loading = Promise.all([get(BODY), ...HAIR_FILES.map(get)]).then(([body, ...hairs]) => ({
    body,
    hair: Object.fromEntries(HAIR_FILES.map((n, i) => [n, hairs[i]])),
  }))
  loading.catch(() => (loading = null))
  return loading
}

export const usesCodeHair = (look: Look) => !MODEL_HAIR[look.hairStyle ?? '']

const skinnedMeshes = (o: THREE.Object3D) => {
  const out: THREE.SkinnedMesh[] = []
  o.traverse((m) => (m as THREE.SkinnedMesh).isSkinnedMesh && out.push(m as THREE.SkinnedMesh))
  return out
}

/** Code joint -> model bone, and which code joints' rotations it takes. */
const DRIVE: [
  string,
  (
    | 'center'
    | 'hips'
    | 'spine'
    | 'head'
    | 'lSh'
    | 'rSh'
    | 'lEl'
    | 'rEl'
    | 'lHand'
    | 'rHand'
    | 'lHip'
    | 'rHip'
    | 'lKn'
    | 'rKn'
  )[],
][] = [
  ['pelvis', ['center', 'hips']],
  ['spine_02', ['spine']],
  ['Head', ['head']],
  ['upperarm_l', ['lSh']],
  ['upperarm_r', ['rSh']],
  ['lowerarm_l', ['lEl']],
  ['lowerarm_r', ['rEl']],
  ['hand_l', ['lHand']],
  ['hand_r', ['rHand']],
  ['thigh_l', ['lHip']],
  ['thigh_r', ['rHip']],
  ['calf_l', ['lKn']],
  ['calf_r', ['rKn']],
]

/**
 * Puts the sculpted body on a bodyless character: skin, hair and clothes coloured from the
 * look, joints lined up, and a sync step that poses the skeleton.
 */
export function wearModel(c: Character, look: Required<Look>, assets: BodyAssets) {
  const model = cloneSkinned(assets.body.scene)
  const holder = new THREE.Group()
  holder.add(model)
  model.updateMatrixWorld(true)

  const meshes = skinnedMeshes(model)
  const body = meshes.reduce((a, b) =>
    a.geometry.attributes.position.count > b.geometry.attributes.position.count ? a : b,
  )
  const skeleton = body.skeleton
  const bone = (name: string) => skeleton.getBoneByName(name)!

  // Landmarks in the bind (T-) pose, before the arms come down.
  const bindAt = (name: string) => bone(name).getWorldPosition(new THREE.Vector3())
  const shoulderX = Math.abs(bindAt('upperarm_l').x)
  const elbowX = Math.abs(bindAt('lowerarm_l').x)
  const wristX = Math.abs(bindAt('hand_l').x)

  // ---- baseline: arms hanging down (the pack is in a T-pose), head a touch bigger ----
  const q = new THREE.Quaternion()
  const parentWorldQ = (b: THREE.Object3D) =>
    b.parent ? b.parent.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion()
  for (const side of ['l', 'r']) {
    const up = bone(`upperarm_${side}`)
    const low = bone(`lowerarm_${side}`)
    const a = up.getWorldPosition(new THREE.Vector3())
    const b = low.getWorldPosition(new THREE.Vector3())
    const dir = b.sub(a).normalize()
    q.setFromUnitVectors(dir, new THREE.Vector3(0, -1, 0))
    const world = up.getWorldQuaternion(new THREE.Quaternion()).premultiply(q)
    up.quaternion.copy(parentWorldQ(up).invert().multiply(world))
    model.updateMatrixWorld(true)
  }
  bone('Head').scale.setScalar(HEAD_SCALE)
  model.updateMatrixWorld(true)

  // Baseline world rotations (model space) and local rotations of every bone.
  const baseWorld = new Map<THREE.Bone, THREE.Quaternion>()
  const baseLocal = new Map<THREE.Bone, THREE.Quaternion>()
  const basePos = new Map<THREE.Bone, THREE.Vector3>()
  for (const b of skeleton.bones) {
    baseWorld.set(b, b.getWorldQuaternion(new THREE.Quaternion()))
    baseLocal.set(b, b.quaternion.clone())
    basePos.set(b, b.position.clone())
  }
  const at = (name: string) => bone(name).getWorldPosition(new THREE.Vector3())

  // ---- materials ----
  const skinC = SKIN_TONES[look.skin] ?? SKIN_TONES[0]
  const hairC = HAIR_COLOURS[look.hairColour] ?? HAIR_COLOURS[0]
  const outfitMat = (c.parts.outfitMat as THREE.MeshStandardMaterial).clone()
  outfitMat.side = THREE.FrontSide
  const srcMat = body.material as THREE.MeshStandardMaterial
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinC,
    map: skinDetailMap(),
    normalMap: srcMat.normalMap,
    roughnessMap: srcMat.roughnessMap,
    roughness: 0.75,
    emissive: new THREE.Color(skinC).multiplyScalar(0.06),
  })
  const pantsMat = new THREE.MeshStandardMaterial({
    color: look.outfitStyle === 'tux' ? '#1b2430' : PANTS,
    roughness: 0.85,
  })
  const shoeMat = new THREE.MeshStandardMaterial({
    color: look.outfitStyle === 'tux' ? '#1b2430' : '#f4f4f2',
    roughness: 0.6,
  })
  const hairMatFor = (src: THREE.Material) => {
    const m = (src as THREE.MeshStandardMaterial).clone()
    m.color.set(hairC)
    m.roughness = 0.5
    return m
  }

  // ---- clothes: each triangle takes the region of the bone that moves it most ----
  const style = look.outfitStyle
  const longSleeves = style === 'jacket' || style === 'hoodie' || style === 'tux'
  const order = ['skin', 'top', 'pants', 'shoes'] as const
  type Kind = (typeof order)[number]
  const geo = body.geometry.clone()
  const pos = geo.attributes.position
  const nor = geo.attributes.normal
  // Where clothes start and stop, measured on the model (in its T-pose bind space), so
  // hems and cuffs are straight lines rather than following the skin weights.
  const neckY = at('neck_01').y
  const pelvisY = at('pelvis').y
  const kneeY = at('calf_l').y
  const ankleY = at('foot_l').y
  const hemY = pelvisY - 0.03
  const kindAt = (x: number, y: number): Kind => {
    const ax = Math.abs(x)
    if (ax > shoulderX + 0.02 && y > pelvisY) {
      // Arm (the bind pose holds the arms straight out).
      if (style === 'sequin') return 'skin'
      const end = longSleeves ? wristX - 0.015 : (shoulderX + elbowX) / 2
      return ax < end ? 'top' : 'skin'
    }
    if (y > neckY - 0.005) return 'skin'
    if (y > hemY) return 'top'
    if (y > ankleY + 0.035) {
      if (style === 'dress') return y > kneeY + 0.06 ? 'top' : 'skin'
      return 'pants'
    }
    return 'shoes'
  }
  const vertexKind: Kind[] = []
  for (let i = 0; i < pos.count; i++) vertexKind.push(kindAt(pos.getX(i), pos.getY(i)))

  // Loose, kid-friendly clothes: the top hangs from the shoulders like a real T-shirt
  // or hoodie instead of hugging the body, and trousers are straight-legged.
  const chestY = (neckY + pelvisY) / 2 + 0.08
  let halfW = 0
  let zMin = Infinity
  let zMax = -Infinity
  for (let i = 0; i < pos.count; i++) {
    const x = Math.abs(pos.getX(i))
    const y = pos.getY(i)
    if (x > shoulderX - 0.02) continue
    if (Math.abs(y - chestY) < 0.04) halfW = Math.max(halfW, x)
    if (y > hemY && y < neckY - 0.06) {
      zMin = Math.min(zMin, pos.getZ(i))
      zMax = Math.max(zMax, pos.getZ(i))
    }
  }
  let navelZ = -Infinity
  const navelY = at('spine_01').y
  for (let i = 0; i < pos.count; i++)
    if (Math.abs(pos.getY(i) - navelY) < 0.03 && Math.abs(pos.getX(i)) < 0.06)
      navelZ = Math.max(navelZ, pos.getZ(i))
  const zc = (zMin + zMax) / 2 - 0.01
  const a = halfW * 0.96
  const bz = ((zMax - zMin) / 2) * 0.86
  const puff = { skin: 0, top: 0.012, pants: 0.01, shoes: 0 }
  const legTop = pelvisY - 0.06
  const legX = { l: at('thigh_l').x * 0.9, r: at('thigh_r').x * 0.9 }
  const ankleX = { l: at('foot_l').x, r: at('foot_r').x }
  const legZ = at('thigh_l').z
  const ankleZ = at('foot_l').z - 0.01
  for (let i = 0; i < pos.count; i++) {
    const kind = vertexKind[i]
    let x = pos.getX(i)
    const y = pos.getY(i)
    let z = pos.getZ(i)
    if (kind === 'top' && (Math.abs(x) < shoulderX + 0.02 || y < pelvisY) && y < neckY - 0.03) {
      // Blend the torso onto an elliptical cylinder, fading out towards the neck.
      const ss = (e0: number, e1: number, v: number) => {
        const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0)))
        return t * t * (3 - 2 * t)
      }
      // Full effect on the chest, fading out at the neck and at the hem, so edges meet cleanly.
      const k = Math.min(1, (neckY - 0.03 - y) / 0.12) * 0.4 * ss(hemY, hemY + 0.1, y)
      const ang = Math.atan2(z - zc, x / a)
      const tx = Math.cos(ang) * a
      const tz = zc + Math.sin(ang) * bz
      x += (tx - x) * k
      z += (tz - z) * k
    }
    if (kind === 'pants' || (style === 'dress' && kind === 'top' && y < hemY)) {
      // Straight legs: each leg's cross-section is pulled towards a circle around its middle.
      const side = x >= 0 ? 'l' : 'r'
      const t = Math.min(1, Math.max(0, (legTop - y) / (legTop - ankleY)))
      const cx = legX[side] * (1 - t) + ankleX[side] * t
      const cz = legZ * (1 - t) + ankleZ * t
      const rt = 0.088 * (1 - t) + 0.066 * t
      const dx = x - cx
      const dz = z - cz
      const r = Math.hypot(dx, dz) || 1e-6
      const fade = Math.min(1, Math.max(0, (hemY - y) / 0.14))
      const nr = r + (rt - r) * 0.7 * fade * fade * (3 - 2 * fade)
      x = cx + (dx / r) * nr
      z = cz + (dz / r) * nr
    }
    if (kind === 'top' && Math.abs(x) < shoulderX && y < neckY - 0.03 && y > hemY) {
      // The front of a loose top hangs straight down, so it doesn't follow the chest.
      const capZ = navelZ + 0.018
      const band = 0.012
      if (z > capZ - band) z = capZ - band + band * Math.tanh((z - (capZ - band)) / band)
    }
    const d = puff[kind]
    pos.setXYZ(i, x + nor.getX(i) * d, y + nor.getY(i) * d, z + nor.getZ(i) * d)
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
  const index = geo.index!
  const buckets: number[][] = order.map(() => [])
  for (let t = 0; t < index.count; t += 3) {
    const a = index.getX(t)
    const b = index.getX(t + 1)
    const cc = index.getX(t + 2)
    // A triangle on a clothing edge goes into every piece it touches; each piece's shader
    // then cuts it along the exact hem line, so edges are straight.
    for (const kind of new Set([vertexKind[a], vertexKind[b], vertexKind[cc]]))
      buckets[order.indexOf(kind)].push(a, b, cc)
  }
  geo.setIndex(buckets.flat())
  geo.clearGroups()
  let start = 0
  buckets.forEach((tris, m) => {
    geo.addGroup(start, tris.length, m)
    start += tris.length
  })
  body.geometry = geo
  // The same hem lines as kindAt, in GLSL, on the bind-pose position.
  const glslKind = `
    int clothKind(vec3 p) {
      float ax = abs(p.x);
      if (ax > ${(shoulderX + 0.02).toFixed(4)} && p.y > ${pelvisY.toFixed(4)}) {
        ${style === 'sequin' ? 'return 0;' : `return ax < ${(longSleeves ? wristX - 0.015 : (shoulderX + elbowX) / 2).toFixed(4)} ? 1 : 0;`}
      }
      if (p.y > ${(neckY - 0.005).toFixed(4)}) return 0;
      if (p.y > ${hemY.toFixed(4)}) return 1;
      if (p.y > ${(ankleY + 0.035).toFixed(4)}) {
        ${style === 'dress' ? `return p.y > ${(kneeY + 0.06).toFixed(4)} ? 1 : 0;` : 'return 2;'}
      }
      return 3;
    }`
  const cut = (m: THREE.Material, kind: number) => {
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vBind;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;')
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vBind;\n${glslKind}`)
        .replace('void main() {', `void main() {\n  if (clothKind(vBind) != ${kind}) discard;`)
    }
    m.customProgramCacheKey = () => `cloth-${kind}-${glslKind}`
  }
  cut(skinMat, 0)
  cut(outfitMat, 1)
  cut(pantsMat, 2)

  // Bare feet are hidden; chunky sneakers sit on the foot bones instead.
  shoeMat.visible = false
  body.material = [skinMat, outfitMat, pantsMat, shoeMat]
  const shoeColour = style === 'tux' ? '#1b2430' : '#f4f4f2'
  const upperMat = new THREE.MeshStandardMaterial({ color: shoeColour, roughness: 0.55 })
  const soleMat = (c.parts.outfitMat as THREE.MeshStandardMaterial).clone()
  soleMat.map = null
  soleMat.color.set(style === 'tux' ? '#0d1117' : (SOLE[look.accent] ?? '#fec96b'))
  let floorY = Infinity
  for (let i = 0; i < pos.count; i++)
    if (vertexKind[i] === 'shoes') floorY = Math.min(floorY, pos.getY(i))
  for (const side of ['l', 'r']) {
    const heel = at(`foot_${side}`)
    const toe = at(`ball_${side}`)
    const len = Math.max(0.2, toe.z - heel.z + 0.17)
    const g = new THREE.Group()
    g.position.set((heel.x + toe.x) / 2, floorY, heel.z - 0.06 + len / 2)
    const up = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, len - 0.104, 8, 16), upperMat)
    up.rotation.x = Math.PI / 2
    up.scale.set(1.08, 1, 0.95)
    up.position.y = 0.062
    g.add(up)
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.056, 0.07, 18), upperMat)
    collar.position.set(0, 0.1, -len / 2 + 0.075)
    g.add(collar)
    const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, len - 0.1, 6, 16), soleMat)
    sole.rotation.x = Math.PI / 2
    sole.scale.set(1.1, 1.02, 0.32)
    sole.position.y = 0.018
    g.add(sole)
    for (let k = 0; k < 3; k++) {
      const lace = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.045, 3, 6), soleMat)
      lace.rotation.z = Math.PI / 2
      lace.position.set(0, 0.112 - k * 0.006, -len / 2 + 0.12 + k * 0.03)
      g.add(lace)
    }
    model.add(g)
    model.updateMatrixWorld(true)
    bone(`foot_${side}`).attach(g)
  }

  // Hems, collar and cuffs: a soft band where each piece of clothing ends, so edges are
  // clean, and a little extra layering in the accent colour.
  const bandMat = soleMat
  const ring = (
    rx: number,
    rz: number,
    tube: number,
    where: THREE.Vector3,
    onto: string,
    mat: THREE.Material,
    tilt?: THREE.Vector3,
  ) => {
    const R = (rx + rz) / 2
    const m = new THREE.Mesh(new THREE.TorusGeometry(R, tube, 8, 40), mat)
    m.scale.set(rx / R, rz / R, 1)
    m.rotation.x = Math.PI / 2
    const g = new THREE.Group()
    g.add(m)
    g.position.copy(where)
    if (tilt) g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tilt)
    model.add(g)
    model.updateMatrixWorld(true)
    bone(onto).attach(g)
    return m
  }
  const bandTube = 0.014
  {
    // Collar: as wide as the neck where the top stops.
    let nx = 0
    let nz0 = Infinity
    let nz1 = -Infinity
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getY(i) - (neckY - 0.005)) > 0.012 || Math.abs(pos.getX(i)) > 0.12) continue
      nx = Math.max(nx, Math.abs(pos.getX(i)))
      nz0 = Math.min(nz0, pos.getZ(i))
      nz1 = Math.max(nz1, pos.getZ(i))
    }
    if (nx > 0)
      ring(
        nx + 0.006,
        (nz1 - nz0) / 2 + 0.006,
        bandTube,
        new THREE.Vector3(0, neckY - 0.005, (nz0 + nz1) / 2),
        'spine_03',
        style === 'tux' ? upperMat : bandMat,
      )
  }
  if (style !== 'sequin') {
    for (const side of ['l', 'r']) {
      const shoulder = at(`upperarm_${side}`)
      const elbow = at(`lowerarm_${side}`)
      const wrist = at(`hand_${side}`)
      const [from, to, t, r, onto] = longSleeves
        ? [elbow, wrist, 0.9, 0.042, `lowerarm_${side}`]
        : [shoulder, elbow, 0.5, 0.056, `upperarm_${side}`]
      const where = from.clone().lerp(to, t)
      const dir = to.clone().sub(from).normalize()
      ring(r, r, bandTube * 0.85, where, onto, style === 'tux' ? upperMat : bandMat, dir)
    }
  }
  body.castShadow = true

  for (const m of meshes) {
    if (m === body) continue
    const mat = m.material as THREE.MeshStandardMaterial
    if (/hair|brow/i.test(mat.name) || /brow|face$/i.test(m.name)) m.material = hairMatFor(mat)
    else m.material = mat.clone()
  }

  // ---- hair: the pack's sculpted hair, bound to this skeleton ----
  const hairFile = MODEL_HAIR[look.hairStyle] ?? BASE_HAIR
  const hairSrc = skinnedMeshes(assets.hair[hairFile].scene)[0]
  if (hairSrc) {
    const hair = new THREE.SkinnedMesh(
      hairSrc.geometry.clone(),
      hairMatFor(hairSrc.material as THREE.Material),
    )
    const byName = new Map(skeleton.bones.map((b) => [b.name, b]))
    const bones = hairSrc.skeleton.bones.map((b) => byName.get(b.name)!)
    model.add(hair)
    hair.bind(new THREE.Skeleton(bones, hairSrc.skeleton.boneInverses), hairSrc.bindMatrix)
    if (look.hairStyle === 'bob') {
      // Long hair, cut to the jaw.
      const p = hair.geometry.attributes.position
      const headY = at('Head').y
      for (let i = 0; i < p.count; i++)
        if (p.getY(i) < headY - 0.02) p.setY(i, headY - 0.02 + (p.getY(i) - headY + 0.02) * 0.25)
      p.needsUpdate = true
    }
  }

  // ---- line the code rig up with the model, in star units ----
  const P = (name: string) => at(name).multiplyScalar(K)
  const j = c.joints
  const set = (o: THREE.Object3D, v: THREE.Vector3) => o.position.copy(v)
  const pelvis = P('pelvis')
  set(j.center, pelvis)
  j.hips.position.set(0, 0, 0)
  set(j.spine, P('spine_02').sub(pelvis))
  c.neck.position.set(0, 0, 0)
  set(j.head, P('Head').sub(P('spine_02')))
  for (const s of ['l', 'r'] as const) {
    set(j[`${s}Sh`], P(`upperarm_${s}`).sub(P('spine_02')))
    set(j[`${s}El`], P(`lowerarm_${s}`).sub(P(`upperarm_${s}`)))
    set(j[`${s}Hand`], P(`hand_${s}`).sub(P(`lowerarm_${s}`)))
    set(j[`${s}Hip`], P(`thigh_${s}`).sub(pelvis))
    set(j[`${s}Kn`], P(`calf_${s}`).sub(P(`thigh_${s}`)))
  }
  // Head centre and size, from the head's own vertices (in bind space, then scaled up).
  const headPos = at('Head')
  const box = new THREE.Box3()
  const v = new THREE.Vector3()
  const src = body.geometry.attributes.position
  for (let i = 0; i < src.count; i++) {
    if (vertexKind[i] !== 'skin') continue
    v.fromBufferAttribute(src, i)
    if (v.y > headPos.y - 0.02) box.expandByPoint(v)
  }
  const centre = box.getCenter(new THREE.Vector3()).sub(headPos).multiplyScalar(HEAD_SCALE)
  const half = ((box.max.x - box.min.x) / 2) * HEAD_SCALE
  c.skull.position.copy(centre.multiplyScalar(K))
  // The code head is 0.52 across at scale 1; hair pieces and hats were sized around ~1.08x that.
  c.skull.scale.setScalar((half * K * 1.08) / 0.52)
  c.centerY = pelvis.y

  holder.scale.setScalar(K)
  c.root.add(holder)

  // ---- posing ----
  const drive = DRIVE.map(([name, from]) => {
    const b = bone(name)
    const pw = b.parent
      ? (baseWorld.get(b.parent as THREE.Bone) ?? new THREE.Quaternion())
      : new THREE.Quaternion()
    return { b, from, pw, pwInv: pw.clone().invert(), local: baseLocal.get(b)! }
  })
  const pelvisBone = bone('pelvis')
  const pelvisParentInv = (baseWorld.get(pelvisBone.parent as THREE.Bone) ?? new THREE.Quaternion())
    .clone()
    .invert()
  const tmp = new THREE.Quaternion()
  const off = new THREE.Vector3()
  c.sync = () => {
    for (const d of drive) {
      tmp.identity()
      for (const n of d.from) tmp.multiply(j[n].quaternion)
      // local = Wp^-1 * Q * Wp * L
      d.b.quaternion.copy(d.pwInv).multiply(tmp).multiply(d.pw).multiply(d.local)
    }
    off.set(0, (j.center.position.y - c.centerY) / K, 0).applyQuaternion(pelvisParentInv)
    pelvisBone.position.copy(basePos.get(pelvisBone)!).add(off)
  }

  const dispose = c.dispose
  c.dispose = () => {
    dispose()
    geo.dispose()
    skinMat.dispose()
    pantsMat.dispose()
    shoeMat.dispose()
    upperMat.dispose()
    soleMat.dispose()
    outfitMat.dispose()
  }
  return c
}
