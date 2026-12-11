import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'

import { HAIR_COLOURS, OUTFIT_COLOURS, SKIN_TONES } from '@/star/options'

import type { Character, JointName, Look } from './character'

/**
 * Cute, chunky kid characters (Kenney "Mini Characters", CC0) that the star wears instead
 * of the code-built body. The code rig still does the posing and dancing: each frame its
 * joint rotations are copied onto the model's bones. The pack's rig has no elbows or knees,
 * so we add them (and re-weight the arms and legs) so dances still bend.
 */

const BASE = '/models/kids/'

/** Which character's head (hair) best fits each hair style, for girls and boys. */
const VARIANTS: Record<'girl' | 'boy', Record<string, string>> = {
  girl: {
    short: 'female-e',
    bob: 'female-e',
    spiky: 'female-e',
    long: 'female-f',
    bun: 'female-b',
    ponytail: 'female-d',
    pigtails: 'female-d',
    curly: 'female-c',
    afro: 'female-c',
  },
  boy: {
    short: 'male-f',
    bob: 'male-e',
    long: 'male-e',
    bun: 'male-f',
    ponytail: 'male-f',
    pigtails: 'male-f',
    spiky: 'male-d',
    curly: 'male-a',
    afro: 'male-a',
  },
}
const ALL = [...new Set([...Object.values(VARIANTS.girl), ...Object.values(VARIANTS.boy)])]

/** Model units to star units: the kids are 0.78 tall. */
const K = 2.2
const PANTS = '#2f4566'

export type KidAssets = { models: Record<string, GLTF>; palette: ImageData }

let loading: Promise<KidAssets> | null = null

export function loadKidAssets(): Promise<KidAssets> {
  if (loading) return loading
  const loader = new GLTFLoader()
  loading = Promise.all(ALL.map((n) => loader.loadAsync(`${BASE}character-${n}.glb`))).then(
    (gltfs) => {
      const models = Object.fromEntries(ALL.map((n, i) => [n, gltfs[i]]))
      // Read the shared colour map once, so colours can be swapped per vertex.
      let img: CanvasImageSource | null = null
      gltfs[0].scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
        if (!img && m?.map?.image) img = m.map.image as CanvasImageSource
      })
      if (!img) throw new Error('No colour map')
      const src = img as unknown as { width: number; height: number }
      const c = document.createElement('canvas')
      c.width = src.width
      c.height = src.height
      const g = c.getContext('2d', { willReadFrequently: true })!
      g.drawImage(img, 0, 0)
      return { models, palette: g.getImageData(0, 0, c.width, c.height) }
    },
  )
  loading.catch(() => (loading = null))
  return loading
}

export const variantFor = (look: Look) =>
  VARIANTS[look.body === 'boy' ? 'boy' : 'girl'][look.hairStyle ?? 'short'] ?? 'female-e'

const smooth = (e0: number, e1: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

type Chain = JointName[]

/**
 * Puts a kid character on a bodyless code character: colours from the look, elbows and
 * knees added, code joints lined up with the bones, and a sync step that poses the skeleton.
 */
export function wearKid(c: Character, look: Required<Look>, assets: KidAssets) {
  const model = cloneSkinned(assets.models[variantFor(look)].scene)
  model.updateMatrixWorld(true)
  const meshes: THREE.SkinnedMesh[] = []
  model.traverse(
    (o) => (o as THREE.SkinnedMesh).isSkinnedMesh && meshes.push(o as THREE.SkinnedMesh),
  )
  const body = meshes.find((m) => m.name.includes('body')) ?? meshes[0]
  const head = meshes.find((m) => m !== body)
  // Own copies: the loaded model is shared between stars.
  body.geometry = body.geometry.clone()
  if (head) head.geometry = head.geometry.clone()
  const skeleton = body.skeleton
  const bone = (name: string) => skeleton.getBoneByName(name)!
  const at = (b: THREE.Object3D) => b.getWorldPosition(new THREE.Vector3())

  const rootB = bone('root')
  const torso = bone('torso')
  const headB = bone('head')
  const hipY = at(torso).y

  // ---- add elbows and knees, and move the lower arm and leg onto them ----
  const extra: THREE.Bone[] = []
  const joints: Record<string, THREE.Bone> = {}
  let armEnd = 0
  let floorY = Infinity
  {
    const p = body.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      armEnd = Math.max(armEnd, Math.abs(p.getX(i)))
      floorY = Math.min(floorY, p.getY(i))
    }
  }
  for (const side of ['left', 'right'] as const) {
    const s = side === 'left' ? 1 : -1
    const arm = bone(`arm-${side}`)
    const elbow = new THREE.Bone()
    elbow.name = `elbow-${side}`
    const ax = at(arm).x
    const ex = ax + (s * armEnd - ax) * 0.5
    elbow.position.set(ex - ax, 0, 0)
    arm.add(elbow)
    const leg = bone(`leg-${side}`)
    const knee = new THREE.Bone()
    knee.name = `knee-${side}`
    const ky = (at(leg).y + floorY) / 2 + 0.01
    knee.position.set(0, ky - at(leg).y, 0)
    leg.add(knee)
    extra.push(elbow, knee)
    joints[`elbow-${side}`] = elbow
    joints[`knee-${side}`] = knee
  }
  model.updateMatrixWorld(true)
  const bones = [...skeleton.bones, ...extra]
  const idx = (b: THREE.Bone) => bones.indexOf(b)
  {
    const g = body.geometry
    const si = g.attributes.skinIndex
    const sw = g.attributes.skinWeight
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      let best = 0
      let w = -1
      for (let k = 0; k < 4; k++)
        if (sw.getComponent(i, k) > w) {
          w = sw.getComponent(i, k)
          best = si.getComponent(i, k)
        }
      const b = bones[best]
      const x = p.getX(i)
      const y = p.getY(i)
      let moved: THREE.Bone | null = null
      let t = 0
      if (b?.name.startsWith('arm-')) {
        moved = joints[b.name.replace('arm', 'elbow')]
        const ex = at(moved).x
        t = smooth(Math.abs(ex) - 0.03, Math.abs(ex) + 0.03, Math.abs(x))
      } else if (b?.name.startsWith('leg-')) {
        moved = joints[b.name.replace('leg', 'knee')]
        const ky = at(moved).y
        t = smooth(ky + 0.02, ky - 0.02, y)
      }
      if (moved) {
        si.setXYZW(i, best, idx(moved), 0, 0)
        sw.setXYZW(i, 1 - t, t, 0, 0)
      }
    }
    si.needsUpdate = true
    sw.needsUpdate = true
  }
  const fullSkeleton = new THREE.Skeleton(bones)
  fullSkeleton.calculateInverses()
  body.bind(fullSkeleton, body.bindMatrix)

  // ---- colours: each vertex's colour comes from the shared palette; swap the roles ----
  const pal = assets.palette
  const colourAt = (u: number, v: number) => {
    const x = Math.min(pal.width - 1, Math.max(0, Math.floor(u * pal.width)))
    const y = Math.min(pal.height - 1, Math.max(0, Math.floor(v * pal.height)))
    const o = (y * pal.width + x) * 4
    return (pal.data[o] << 16) | (pal.data[o + 1] << 8) | pal.data[o + 2]
  }
  const keysOf = (m: THREE.Mesh) => {
    const uv = m.geometry.attributes.uv
    const out: number[] = []
    for (let i = 0; i < uv.count; i++) out.push(colourAt(uv.getX(i), uv.getY(i)))
    return out
  }
  const mode = (list: number[]) => {
    const n = new Map<number, number>()
    for (const k of list) n.set(k, (n.get(k) ?? 0) + 1)
    let best = -1
    let bn = 0
    for (const [k, v] of n)
      if (v > bn) {
        bn = v
        best = k
      }
    return best
  }
  const lum = (k: number) =>
    (0.3 * ((k >> 16) & 255) + 0.59 * ((k >> 8) & 255) + 0.11 * (k & 255)) / 255
  const sat = (k: number) => {
    const r = (k >> 16) & 255
    const g = (k >> 8) & 255
    const b = k & 255
    return (Math.max(r, g, b) - Math.min(r, g, b)) / 255
  }

  const near = (a: number, b: number) =>
    Math.abs(((a >> 16) & 255) - ((b >> 16) & 255)) +
      Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) +
      Math.abs((a & 255) - (b & 255)) <
    90
  const style = look.outfitStyle
  const skinC = new THREE.Color(SKIN_TONES[look.skin] ?? SKIN_TONES[0])
  const hairC = new THREE.Color(HAIR_COLOURS[look.hairColour] ?? HAIR_COLOURS[0])
  const outfitC = new THREE.Color(OUTFIT_COLOURS[look.outfit] ?? OUTFIT_COLOURS[0])
  const accentC = new THREE.Color(OUTFIT_COLOURS[look.accent] ?? OUTFIT_COLOURS[4])
  const pantsC = new THREE.Color(
    style === 'tux'
      ? '#1b2430'
      : style === 'dress'
        ? (OUTFIT_COLOURS[look.outfit] ?? PANTS)
        : PANTS,
  )
  const shoeC = new THREE.Color(style === 'tux' ? '#1b2430' : '#f4f4f2')
  const soleC = style === 'tux' ? new THREE.Color('#0d1117') : accentC

  const bodyKeys = keysOf(body)
  const bp = body.geometry.attributes.position
  const pick = (test: (x: number, y: number, z: number) => boolean) => {
    const out: number[] = []
    for (let i = 0; i < bp.count; i++)
      if (test(bp.getX(i), bp.getY(i), bp.getZ(i))) out.push(bodyKeys[i])
    return mode(out)
  }
  // Skin: the ears are always bare skin, so their colour is the character's skin swatch.
  let skinKey = pick((x) => Math.abs(x) > armEnd - 0.04)
  if (head) {
    const hp = head.geometry.attributes.position
    const hk = keysOf(head)
    let maxX = 0
    for (let i = 0; i < hp.count; i++) maxX = Math.max(maxX, Math.abs(hp.getX(i)))
    const hy = at(headB).y
    const ears = hk.filter(
      (_, i) =>
        Math.abs(hp.getX(i)) > maxX * 0.93 && hp.getY(i) > hy + 0.05 && hp.getY(i) < hy + 0.22,
    )
    if (ears.length) skinKey = mode(ears)
  }
  const shirtKey = pick(
    (x, y, z) => Math.abs(x) < 0.12 && y > hipY + 0.05 && y < hipY + 0.17 && z > 0,
  )
  const shoeTop = floorY + 0.045
  const sleeveEnd =
    style === 'sequin'
      ? 0
      : style === 'tee' || style === 'dress'
        ? at(joints['elbow-left']).x * 0.85
        : armEnd - 0.06
  const shoulderX = Math.abs(at(bone('arm-left')).x) + 0.03

  const paint = (m: THREE.SkinnedMesh, isHead: boolean) => {
    const keys = isHead ? keysOf(m) : bodyKeys
    const p = m.geometry.attributes.position
    const colours = new Float32Array(p.count * 3)
    const hairKey = isHead
      ? mode(keys.filter((k, i) => p.getY(i) > at(headB).y + 0.3 && k !== skinKey))
      : -1
    const col = new THREE.Color()
    for (let i = 0; i < p.count; i++) {
      const k = keys[i]
      const x = p.getX(i)
      const y = p.getY(i)
      const ax = Math.abs(x)
      const orig = new THREE.Color().setHex(k, THREE.SRGBColorSpace)
      if (isHead) {
        if (k === skinKey || near(k, skinKey)) col.copy(skinC)
        else if (lum(k) < 0.22 && sat(k) < 0.25)
          col.copy(orig) // eyes, mouth
        else if (lum(k) > 0.65 && sat(k) < 0.12)
          col.copy(orig) // glasses
        else if (k === hairKey) col.copy(hairC)
        else col.copy(hairC).multiplyScalar(lum(k) < lum(hairKey) ? 0.75 : 1.1)
      } else if (y < shoeTop) {
        col.copy(y < floorY + 0.015 || lum(k) < 0.25 ? soleC : shoeC)
      } else if (y < hipY - 0.005) {
        col.copy(k === skinKey && style === 'dress' ? skinC : pantsC)
      } else if (ax > shoulderX && y > hipY + 0.05) {
        // Arms: sleeves to the length the outfit has, skin below.
        col.copy(ax < Math.abs(sleeveEnd) ? outfitC : skinC)
      } else if (k === skinKey || near(k, skinKey)) col.copy(skinC)
      else if (k === shirtKey || sat(k) > 0.12 || lum(k) > 0.5) col.copy(outfitC)
      else col.copy(lum(k) < 0.2 ? orig : accentC)
      col.toArray(colours, i * 3)
    }
    m.geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3))
    m.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 })
    m.castShadow = true
  }
  paint(body, false)
  if (head) paint(head, true)

  // ---- arms down from the T-pose, then remember the baseline ----
  for (const side of ['left', 'right'] as const) {
    const arm = bone(`arm-${side}`)
    const s = side === 'left' ? 1 : -1
    const dir = new THREE.Vector3(s, 0, 0)
    const down = new THREE.Vector3(s * 0.18, -1, 0).normalize()
    const q = new THREE.Quaternion().setFromUnitVectors(dir, down)
    arm.quaternion.premultiply(q)
  }
  model.updateMatrixWorld(true)
  const baseWorld = new Map<THREE.Object3D, THREE.Quaternion>()
  const baseLocal = new Map<THREE.Object3D, THREE.Quaternion>()
  for (const b of bones) {
    baseWorld.set(b, b.getWorldQuaternion(new THREE.Quaternion()))
    baseLocal.set(b, b.quaternion.clone())
  }

  // ---- line the code rig up with the model, in star units ----
  const P = (b: THREE.Object3D) => at(b).multiplyScalar(K)
  const j = c.joints
  const pivot = new THREE.Vector3(0, hipY, at(torso).z)
  const centre = pivot.clone().multiplyScalar(K)
  j.center.position.copy(centre)
  j.hips.position.set(0, 0, 0)
  j.spine.position.copy(P(torso).sub(centre))
  c.neck.position.set(0, 0, 0)
  j.head.position.copy(P(headB).sub(P(torso)))
  for (const [s, side] of [
    ['l', 'left'],
    ['r', 'right'],
  ] as const) {
    const arm = bone(`arm-${side}`)
    const elbow = joints[`elbow-${side}`]
    j[`${s}Sh`].position.copy(P(arm).sub(P(torso)))
    j[`${s}El`].position.copy(P(elbow).sub(P(arm)))
    j[`${s}Hand`].position.copy(P(elbow).sub(P(arm)).multiplyScalar(0.95))
    const leg = bone(`leg-${side}`)
    j[`${s}Hip`].position.copy(P(leg).sub(centre))
    j[`${s}Kn`].position.copy(P(joints[`knee-${side}`]).sub(P(leg)))
  }
  if (head) {
    const box = new THREE.Box3().setFromBufferAttribute(
      head.geometry.attributes.position as THREE.BufferAttribute,
    )
    const mid = box.getCenter(new THREE.Vector3())
    c.skull.position.copy(mid.sub(at(headB)).multiplyScalar(K))
    c.skull.scale.setScalar((((box.max.x - box.min.x) / 2) * K * 0.82) / 0.52)
  }
  c.centerY = centre.y

  const holder = new THREE.Group()
  holder.add(model)
  holder.scale.setScalar(K)
  c.root.add(holder)

  // ---- posing: local = Wp^-1 * Qrel * Wp * L for each driven bone ----
  const drive: { b: THREE.Object3D; rel: Chain }[] = [
    { b: torso, rel: ['spine'] },
    { b: headB, rel: ['head'] },
    { b: bone('arm-left'), rel: ['lSh'] },
    { b: bone('arm-right'), rel: ['rSh'] },
    { b: joints['elbow-left'], rel: ['lEl'] },
    { b: joints['elbow-right'], rel: ['rEl'] },
    { b: bone('leg-left'), rel: ['lHip'] },
    { b: bone('leg-right'), rel: ['rHip'] },
    { b: joints['knee-left'], rel: ['lKn'] },
    { b: joints['knee-right'], rel: ['rKn'] },
  ]
  const prepared = drive.map(({ b, rel }) => {
    const pw = baseWorld.get(b.parent as THREE.Object3D) ?? new THREE.Quaternion()
    return { b, rel, pw, pwInv: pw.clone().invert(), local: baseLocal.get(b)! }
  })
  const rootLocal = rootB.quaternion.clone()
  const rootPos = rootB.position.clone()
  const q = new THREE.Quaternion()
  const v = new THREE.Vector3()
  c.sync = () => {
    // The whole body turns about the hips, and drops or lifts with the centre joint.
    q.copy(j.center.quaternion).multiply(j.hips.quaternion)
    rootB.quaternion.copy(q).multiply(rootLocal)
    v.copy(pivot).applyQuaternion(q)
    rootB.position.copy(rootPos).add(pivot).sub(v)
    rootB.position.y += (j.center.position.y - c.centerY) / K
    for (const d of prepared) {
      q.identity()
      for (const n of d.rel) q.multiply(j[n].quaternion)
      d.b.quaternion.copy(d.pwInv).multiply(q).multiply(d.pw).multiply(d.local)
    }
  }

  const dispose = c.dispose
  c.dispose = () => {
    dispose()
    for (const m of meshes) {
      m.geometry.dispose()
      ;(m.material as THREE.Material).dispose()
    }
  }
  return c
}
