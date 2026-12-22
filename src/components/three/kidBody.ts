import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'

import { HAIR_COLOURS, OUTFIT_COLOURS, SKIN_TONES } from '@/star/options'

import type { Character, JointName, Look } from './character'
import { growHair, HEAD_HALF, HEAD_MID, headParts, trimHead } from './kidHair'

/**
 * Cute, chunky kid characters (Kenney "Mini Characters", CC0) that the star wears instead
 * of the code-built body. The code rig still does the posing and dancing: each frame its
 * joint rotations are copied onto the model's bones. The pack's rig has no elbows or knees,
 * so we add them (and re-weight the arms and legs) so dances still bend.
 */

const BASE = '/models/kids/'

/**
 * Which character each hair style starts from, for girls and boys. The styles the pack has no
 * hair for start from its plain cap of hair; kidHair.ts builds the rest on top.
 */
const VARIANTS: Record<'girl' | 'boy', Record<string, string>> = {
  girl: { bun: 'female-b', pigtails: 'female-f' },
  boy: { spiky: 'male-d' },
}
const PLAIN = { girl: 'female-d', boy: 'male-f' }

/** Model units to star units: the kids are 0.78 tall. */
const K = 2.2
const PANTS = '#2f4566'

export type KidAssets = { models: Record<string, GLTF>; palette: ImageData | null }

/** One shared set: models arrive one at a time, as each is first needed. */
const assets: KidAssets = { models: {}, palette: null }
const loads = new Map<string, Promise<GLTF>>()

/** Reads the shared colour map once, so colours can be swapped per vertex. */
function readPalette(gltf: GLTF) {
  let img: CanvasImageSource | null = null
  gltf.scene.traverse((o) => {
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
  return g.getImageData(0, 0, c.width, c.height)
}

/** The shared set, for looks whose model has loaded (see hasKid). */
export const kidAssets = () => assets

/** True once the model this look wears has loaded. */
export const hasKid = (look: Look) => !!assets.models[variantFor(look)] && !!assets.palette

/** Loads just the model this look wears (about 170 KB), and the colour map with the first. */
export function loadKidAssets(look: Look): Promise<KidAssets> {
  const name = variantFor(look)
  let p = loads.get(name)
  if (!p) {
    p = new GLTFLoader().loadAsync(`${BASE}character-${name}.glb`).then((gltf) => {
      if (!assets.palette) assets.palette = readPalette(gltf)
      assets.models[name] = gltf
      return gltf
    })
    p.catch(() => loads.delete(name))
    loads.set(name, p)
  }
  return p.then(() => assets)
}

const bodyOf = (look: Look) => (look.body === 'boy' ? 'boy' : 'girl')

export const variantFor = (look: Look) =>
  VARIANTS[bodyOf(look)][look.hairStyle ?? 'short'] ?? PLAIN[bodyOf(look)]

const smooth = (e0: number, e1: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

type Chain = JointName[]

/**
 * Hats, bows, flowers and headphones are placed for a round head: this sits them on the box-shaped
 * one, on top of whatever hair the star has. `unit` turns model units into the skull's own.
 */
function seatExtra(
  c: Character,
  look: Required<Look>,
  head: THREE.Mesh,
  hair: THREE.Mesh[],
  headAt: THREE.Vector3,
  unit: number,
  accent: THREE.Color,
) {
  if (!c.parts.extra.length || look.accessory === 'mic') return
  const bare = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
  const solids = [
    new THREE.Mesh(head.geometry, bare),
    ...hair.map((h) => {
      const m = new THREE.Mesh(h.geometry, bare)
      m.position.copy(h.parent!.position).add(headAt)
      m.updateMatrixWorld()
      return m
    }),
  ]
  /** Where a line straight down (or straight back) at this place meets the head, in skull units. */
  const hit = (from: THREE.Vector3, dir: THREE.Vector3) => {
    const got = new THREE.Raycaster(from, dir).intersectObjects(solids)[0]
    return got ? got.point.sub(HEAD_MID).multiplyScalar(unit) : null
  }
  const down = (x: number, z: number) => hit(new THREE.Vector3(x, 2, z), new THREE.Vector3(0, -1, 0))
  /** The top of the hair under something this wide. */
  const topOf = (r: number) => {
    let y = 0
    for (const [x, z] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) y = Math.max(y, down(x, z - 0.01)?.y ?? 0)
    return y
  }
  const half = HEAD_HALF * unit
  const [first, second, third] = c.parts.extra as (THREE.Mesh | undefined)[]
  if (!first) return
  switch (look.accessory) {
    case 'tophat':
      first.scale.setScalar(1.2)
      first.position.set(0.06, topOf(0.06), -0.02)
      break
    case 'crown':
      first.scale.setScalar(1.45)
      first.position.set(0, topOf(0.07) + 0.09, -0.02)
      first.rotation.x = -0.06
      break
    case 'headphones': {
      const top = topOf(0.03) + 0.05
      const wide = half + 0.24
      const ears = -0.17
      first.position.set(0, ears, -0.16)
      first.scale.set(wide / 0.6, (top - ears) / 0.6, 1.5)
      for (const [cup, s] of [[second, 1], [third, -1]] as const) {
        cup?.position.set(s * wide, ears, -0.16)
        cup?.scale.setScalar(1.35)
      }
      break
    }
    case 'bow': {
      const spot = down(0.09, 0.1)
      first.scale.setScalar(1.7)
      first.position.set(0.09 * unit, (spot?.y ?? half) + 0.08, 0.1 * unit)
      first.rotation.set(0, 0, -0.22)
      break
    }
    case 'cap': {
      // A cap cut for this head: a soft-cornered crown and a flat peak.
      const y = topOf(0.09)
      const size = half * 2 + 0.06
      const cloth = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.7 })
      const put = (m: THREE.Mesh, geo: THREE.BufferGeometry, at: [number, number, number]) => {
        m.geometry.dispose()
        ;(m.material as THREE.Material).dispose()
        m.geometry = geo
        m.material = cloth
        m.position.set(...at)
        m.rotation.set(0, 0, 0)
      }
      put(first, new RoundedBoxGeometry(size, 0.46, size + 0.16, 4, 0.18), [0, y - 0.09, 0.08])
      if (second) {
        put(second, new RoundedBoxGeometry(size * 0.8, 0.08, 0.5, 3, 0.04), [0, y - 0.25, half + 0.34])
        second.rotation.x = 0.1
      }
      break
    }
    case 'flower': {
      const spot = hit(new THREE.Vector3(-0.105, 0.605, 1), new THREE.Vector3(0, 0, -1))
      if (!spot) break
      first.position.copy(spot)
      first.position.z += 0.08
      first.rotation.set(0, 0, 0)
      first.children[0].position.set(0, 0, 0) // it sat out at the round head's surface
      first.scale.setScalar(1.35)
      break
    }
  }
  bare.dispose()
}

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
  body.geometry = body.geometry.toNonIndexed()
  if (head) {
    head.geometry = head.geometry.clone()
    trimHead(head.geometry, bodyOf(look), look.hairStyle)
  }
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
  const pal = assets.palette!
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
  const pantsC = new THREE.Color(style === 'tux' ? '#1b2430' : PANTS)
  const shoeC = new THREE.Color(style === 'tux' ? '#1b2430' : '#f4f4f2')
  // Plain soles, a shade darker than the shoe: no stripe of colour at the feet.
  const soleC = style === 'tux' ? new THREE.Color('#0d1117') : shoeC.clone().multiplyScalar(0.8)

  const bodyKeys = keysOf(body)
  const bp = body.geometry.attributes.position
  const pick = (test: (x: number, y: number, z: number) => boolean) => {
    const out: number[] = []
    for (let i = 0; i < bp.count; i++)
      if (test(bp.getX(i), bp.getY(i), bp.getZ(i))) out.push(bodyKeys[i])
    return mode(out)
  }
  // Skin: the chin on the front of the face is always bare skin, so its colour is the character's skin swatch.
  let skinKey = pick((x) => Math.abs(x) > armEnd - 0.04)
  if (head) {
    const hp = head.geometry.attributes.position
    const hk = keysOf(head)
    let minY = Infinity
    let maxZ = -Infinity
    for (let i = 0; i < hp.count; i++) {
      minY = Math.min(minY, hp.getY(i))
      if (Math.abs(hp.getX(i)) < 0.1) maxZ = Math.max(maxZ, hp.getZ(i))
    }
    const chin = hk.filter(
      (_, i) =>
        Math.abs(hp.getX(i)) < 0.16 &&
        hp.getY(i) < minY + 0.06 &&
        hp.getZ(i) > maxZ * 0.5 &&
        lum(hk[i]) > 0.3,
    )
    if (chin.length) skinKey = mode(chin)
  }

  // ---- clothes: every triangle takes one flat colour from where it sits on the body, so the
  // edges between shirt, sleeve, hand, trousers and shoes are crisp. The outfit triangles get
  // their own material with the pattern on it. ----
  const dressBody = () => {
    const g = body.geometry
    const p = g.attributes.position
    const tris = p.count / 3
    const armX = Math.abs(at(bone('arm-left')).x) + 0.045
    const span = armEnd - armX
    const sleeve = style === 'tee' || style === 'dress' || style === 'sequin' ? 0.36 : 0.64
    const cuff = style === 'jacket' || style === 'tux' || style === 'hoodie'
    const legsBare = style === 'dress'
    const colours = new Float32Array(p.count * 3)
    const uvs = new Float32Array(p.count * 2)
    const plain: number[] = []
    const cloth: number[] = []
    const a = new THREE.Vector3()
    const b = new THREE.Vector3()
    const c = new THREE.Vector3()
    const n = new THREE.Vector3()
    for (let t = 0; t < tris; t++) {
      a.fromBufferAttribute(p, t * 3)
      b.fromBufferAttribute(p, t * 3 + 1)
      c.fromBufferAttribute(p, t * 3 + 2)
      const cx = Math.abs(a.x + b.x + c.x) / 3
      const topY = Math.max(a.y, b.y, c.y)
      let col: THREE.Color | null = null // null: outfit
      // Legs first: a triangle wholly below the hip. One that crosses the hip (the shirt's
      // hem) stays shirt, so the hem edge is straight rather than cut diagonally.
      if (topY < hipY + 0.004 && cx < armEnd * 0.5) {
        if (topY < floorY + 0.034) col = soleC
        // The whole shoe, up to the ring above its pointed tongue (the pack's shoes end
        // about 8.5 cm up), so no trouser colour pokes down into it as a zigzag.
        else if (topY < floorY + 0.088) col = shoeC
        else col = legsBare ? skinC : pantsC
      } else if (cx > armX) {
        const f = (cx - armX) / span
        if (f > 0.64) col = skinC
        else if (f > sleeve) col = skinC
        else if (cuff && f > sleeve - 0.1) col = accentC
      }
      const verts = [t * 3, t * 3 + 1, t * 3 + 2]
      if (col) {
        for (const v of verts) col.toArray(colours, v * 3)
        plain.push(...verts)
      } else {
        // planar UVs facing the way the triangle faces, about one pattern tile per 6 cm
        n.subVectors(b, a).cross(c.clone().sub(a)).normalize()
        const ax = Math.abs(n.x)
        const ay = Math.abs(n.y)
        for (const v of verts) {
          const x = p.getX(v)
          const y = p.getY(v)
          const z = p.getZ(v)
          const [u, w] =
            ax > Math.abs(n.z) && ax > ay ? [z, y] : ay > Math.abs(n.z) ? [x, z] : [x, y]
          uvs[v * 2] = u / 0.07
          uvs[v * 2 + 1] = w / 0.07
          new THREE.Color(1, 1, 1).toArray(colours, v * 3)
        }
        cloth.push(...verts)
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(colours, 3))
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
    g.setIndex([...plain, ...cloth])
    g.clearGroups()
    g.addGroup(0, plain.length, 0)
    g.addGroup(plain.length, cloth.length, 1)
    const fabric = new THREE.CanvasTexture(
      drawFabric(outfitC, accentC, look.pattern, style === 'sequin'),
    )
    fabric.colorSpace = THREE.SRGBColorSpace
    fabric.wrapS = fabric.wrapT = THREE.RepeatWrapping
    fabric.anisotropy = 4
    const clothMat = new THREE.MeshStandardMaterial({
      map: fabric,
      roughness: style === 'sequin' ? 0.32 : 0.7,
      metalness: style === 'sequin' ? 0.35 : 0,
    })
    body.material = [
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }),
      clothMat,
    ]
    body.castShadow = true

    // The front of the outfit: what makes each style itself.
    let frontZ = -Infinity
    let topY = -Infinity
    for (let i = 0; i < p.count; i++)
      if (Math.abs(p.getX(i)) < armX - 0.02 && p.getY(i) > hipY) {
        frontZ = Math.max(frontZ, p.getZ(i))
        topY = Math.max(topY, p.getY(i))
      }
    const w = (armX - 0.045) * 2
    const h = topY - hipY
    const print = new THREE.CanvasTexture(drawOutfitFront(style, outfitC, accentC))
    print.colorSpace = THREE.SRGBColorSpace
    const front = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({
        map: print,
        transparent: true,
        roughness: 0.7,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    )
    front.position.set(0, h / 2 + 0.002, frontZ + 0.002 - at(torso).z)
    torso.add(front)
    if (style === 'dress') {
      // a short twirl skirt round the waist
      const skirt = new THREE.Mesh(
        new THREE.CylinderGeometry(armX * 0.98, armX * 1.55, 0.075, 20, 1, true),
        clothMat.clone(),
      )
      ;(skirt.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide
      skirt.position.set(0, -0.03, 0.0)
      skirt.castShadow = true
      torso.add(skirt)
      const hem = new THREE.Mesh(
        new THREE.TorusGeometry(armX * 1.55, 0.008, 6, 24),
        new THREE.MeshStandardMaterial({ color: accentC, roughness: 0.6 }),
      )
      hem.rotation.x = Math.PI / 2
      hem.position.set(0, -0.067, 0)
      torso.add(hem)
    }
  }

  // The flat front of the face and the little blocks the pack sits on it for eyes, brows and mouth.
  const dist = (a: number, b: number) =>
    Math.abs(((a >> 16) & 255) - ((b >> 16) & 255)) +
    Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) +
    Math.abs((a & 255) - (b & 255))
  // The hair swatch: the commonest colour on top of the head that is clearly not skin.
  const hairKeyOf = (m: THREE.Mesh, keys: number[]) => {
    const p = m.geometry.attributes.position
    return mode(keys.filter((k, i) => p.getY(i) > at(headB).y + 0.3 && dist(k, skinKey) > 45))
  }
  // Skin on the head: close to the ear colour, and closer to it than to the hair (ginger hair is close too).
  const skinOnHead = (k: number, hairKey: number) =>
    k === skinKey || (near(k, skinKey) && dist(k, skinKey) < dist(k, hairKey))
  const faceOf = (m: THREE.Mesh, keys: number[]) => {
    const p = m.geometry.attributes.position
    const hairKey = hairKeyOf(m, keys)
    const isSkin = (i: number) => skinOnHead(keys[i], hairKey)
    let z = -Infinity
    for (let i = 0; i < p.count; i++)
      if (isSkin(i) && Math.abs(p.getX(i)) < 0.1) z = Math.max(z, p.getZ(i))
    let bottom = Infinity
    let half = 0
    for (let i = 0; i < p.count; i++)
      if (isSkin(i) && Math.abs(p.getZ(i) - z) < 0.003) {
        bottom = Math.min(bottom, p.getY(i))
        half = Math.max(half, Math.abs(p.getX(i)))
      }
    // They sit just proud of the face (hair that hangs over the face stands further out).
    const onPlane = (i: number) =>
      p.getZ(i) > z + 0.0005 &&
      p.getZ(i) < z + 0.005 &&
      Math.abs(p.getX(i)) < 0.125 &&
      p.getY(i) > bottom
    // The pack's eyes, brows and mouth are small dark blocks sitting on the face.
    const feat = new THREE.Box3()
    for (let i = 0; i < p.count; i++)
      if (onPlane(i) && lum(keys[i]) < 0.35)
        feat.expandByPoint(new THREE.Vector3(p.getX(i), p.getY(i), z))
    if (feat.isEmpty() || !Number.isFinite(z))
      feat.set(new THREE.Vector3(-0.1, bottom + 0.06, z), new THREE.Vector3(0.1, bottom + 0.16, z))
    const top = feat.max.y + 0.012
    // Anything else on the face plane below the fringe (glasses too) is removed as well.
    // Glasses: pale or lilac pieces at eye height, including the arms that run back over the ears.
    const glassy = (k: number) => (k & 255) - ((k >> 16) & 255) > 25 || lum(k) > 0.75
    const isFeature = (i: number) =>
      !isSkin(i) &&
      ((onPlane(i) && p.getY(i) < top) ||
        (glassy(keys[i]) &&
          p.getY(i) > feat.min.y - 0.03 &&
          p.getY(i) < top + 0.02 &&
          p.getZ(i) > -0.05))
    let raised = z
    for (let i = 0; i < p.count; i++) if (isFeature(i)) raised = Math.max(raised, p.getZ(i))
    return { z, raised, hairKey, isSkin, isFeature, feat }
  }

  const paint = (m: THREE.SkinnedMesh, isHead: boolean) => {
    const keys = isHead ? keysOf(m) : bodyKeys
    const p = m.geometry.attributes.position
    const colours = new Float32Array(p.count * 3)
    const face = isHead ? faceOf(m, keys) : null
    const hairKey = face?.hairKey ?? -1
    const parts = isHead ? headParts(m.geometry) : []
    const featureAt = face ? Array.from({ length: p.count }, (_, i) => face.isFeature(i)) : []
    if (face) {
      // The pack's raised eye, brow and mouth blocks: pressed flat into the face so their
      // edges don't shade into frowns once they are skin coloured.
      const nrm = m.geometry.attributes.normal
      for (let i = 0; i < p.count; i++)
        if (featureAt[i] && p.getZ(i) > face.z && p.getZ(i) < face.z + 0.012) {
          p.setZ(i, face.z - 0.0005)
          nrm.setXYZ(i, 0, 0, 1)
        }
      nrm.needsUpdate = true
      p.needsUpdate = true
      m.geometry.computeBoundingBox()
      m.geometry.computeBoundingSphere()
    }
    const col = new THREE.Color()
    for (let i = 0; i < p.count; i++) {
      const k = keys[i]
      if (isHead) {
        // The face and ears are skin right up to the hairline, and a head band is not.
        if (parts[i] === 'face' || parts[i] === 'ear') col.copy(skinC)
        else if (parts[i] === 'band') col.copy(accentC)
        else if (parts[i] === 'hair') col.copy(hairC)
        else if (face?.isSkin(i)) col.copy(skinC)
        else if (featureAt[i])
          col.copy(skinC) // the pack's eyes, brows, mouth and glasses: our own face goes on top
        else if (k === hairKey) col.copy(hairC)
        else col.copy(hairC).multiplyScalar(lum(k) < lum(hairKey) ? 0.75 : 1.1)
      }
      col.toArray(colours, i * 3)
    }
    m.geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3))
    m.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 })
    m.castShadow = true
    return face
  }
  dressBody()
  const headFace = head ? paint(head, true) : null

  // ---- our own face: eyes, mouth and blush from the look, drawn on the front of the head ----
  if (head) {
    const hk = keysOf(head)
    const hy = at(headB).y
    const f = headFace ?? faceOf(head, hk)
    const feat = f.feat
    const front = f.raised
    const faceW = Math.max(0.16, feat.max.x - feat.min.x)
    const eyeY = feat.max.y - 0.025
    const mouthY = feat.min.y + 0.012
    const z = front + 0.003
    const eyeScale = 0.75 + ((look.eyeSize ?? 2) / 4) * 0.55
    const blush = (look.blush ?? 2) / 4
    const faceGroup = new THREE.Group()
    faceGroup.position.set(0, 0, 0)
    headB.add(faceGroup)
    const local = (x: number, y: number) => new THREE.Vector3(x, y - hy, z - at(headB).z)
    const decal = (canvas: HTMLCanvasElement, w: number, h: number, x: number, y: number) => {
      const t = new THREE.CanvasTexture(canvas)
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 4
      const mat = new THREE.MeshBasicMaterial({
        map: t,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      })
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)
      mesh.position.copy(local(x, y))
      mesh.renderOrder = 2
      faceGroup.add(mesh)
      return mesh
    }
    const eyeW = faceW * 0.36 * eyeScale
    const eyeX = faceW * 0.3
    for (const side of [1, -1]) {
      const kind = look.eyes === 'wink' && side === -1 ? 'happy' : look.eyes
      const e = decal(drawEye(kind), eyeW, eyeW, side * eyeX, eyeY - eyeW * 0.15)
      c.parts.eyes.push(e)
    }
    decal(drawMouth(look.mouth), faceW * 0.42, faceW * 0.21, 0, mouthY + 0.005)
    if (blush > 0) {
      for (const side of [1, -1]) {
        const b = decal(drawBlush(), faceW * 0.3, faceW * 0.18, side * faceW * 0.48, mouthY + 0.03)
        ;(b.material as THREE.MeshBasicMaterial).opacity = 0.25 + blush * 0.6
      }
    }
    // Glasses and the party mask lie flat on this face instead of wrapping a round head.
    if (look.accessory === 'glasses' || look.accessory === 'mask') {
      c.skull.traverse((o) => {
        const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry & {
          parameters?: { radiusTop?: number; openEnded?: boolean }
        }
        if (!g) return
        if (
          g.type === 'ExtrudeGeometry' ||
          (g.type === 'CylinderGeometry' && g.parameters?.openEnded)
        )
          o.visible = false
        if (g.type === 'BoxGeometry' && look.accessory === 'glasses') o.visible = false
      })
      const gw = 2 * eyeX + eyeW * 1.6
      const gh = eyeW * 1.6
      const art = drawSpecs(
        look.accessory,
        `#${accentC.getHexString(THREE.SRGBColorSpace)}`,
        eyeX / gw,
        (eyeW * 0.5) / gw,
        gh / gw,
      )
      const specs = decal(art, gw, gh, 0, eyeY - eyeW * 0.15)
      specs.position.z += 0.004
      specs.renderOrder = 3
    }
  }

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
    const headAt = at(headB)
    const hairMat = new THREE.MeshStandardMaterial({ color: hairC, roughness: 0.62 })
    const tieMat = new THREE.MeshStandardMaterial({ color: accentC, roughness: 0.5 })
    const grown = growHair(headB, headAt, bodyOf(look), look.hairStyle, hairMat, tieMat)
    c.parts.sways.push(...grown.sways)

    c.skull.position.copy(HEAD_MID).sub(headAt).multiplyScalar(K)
    const skullScale = (HEAD_HALF * K * 0.82) / 0.52
    c.skull.scale.setScalar(skullScale)
    seatExtra(c, look, head, grown.meshes, headAt, K / skullScale, accentC)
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
    holder.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      m.geometry.dispose()
      for (const mat of ([] as THREE.Material[]).concat(m.material)) {
        ;(mat as THREE.MeshStandardMaterial).map?.dispose()
        mat.dispose()
      }
    })
  }
  return c
}

// ---------- face drawings (canvas, so every pick changes the face) ----------

const INK = '#2a1b16'

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!] as const
}

function drawEye(kind: string) {
  const [c, g] = canvas(128, 128)
  g.lineCap = 'round'
  g.lineJoin = 'round'
  const star = (cx: number, cy: number, r1: number, r2: number, fill: string) => {
    g.beginPath()
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? r2 : r1
      const a = (Math.PI / 5) * i - Math.PI / 2
      g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
    }
    g.closePath()
    g.fillStyle = fill
    g.fill()
  }
  if (kind === 'happy') {
    g.strokeStyle = INK
    g.lineWidth = 14
    g.beginPath()
    g.arc(64, 78, 30, Math.PI * 1.1, Math.PI * 1.9)
    g.stroke()
  } else if (kind === 'starry') {
    star(64, 66, 44, 19, '#fec96b')
    g.strokeStyle = INK
    g.lineWidth = 5
    g.stroke()
  } else {
    g.fillStyle = INK
    g.beginPath()
    g.ellipse(64, 66, 26, 34, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#ffffff'
    g.beginPath()
    g.arc(74, 52, kind === 'sparkle' ? 11 : 9, 0, Math.PI * 2)
    g.fill()
    g.beginPath()
    g.arc(56, 82, 5, 0, Math.PI * 2)
    g.fill()
    if (kind === 'sparkle') star(52, 50, 9, 4, '#ffffff')
    if (kind === 'sleepy') {
      // Heavy eyelid: the top half is covered by a lid line.
      g.globalCompositeOperation = 'destination-out'
      g.fillRect(0, 0, 128, 62)
      g.globalCompositeOperation = 'source-over'
      g.strokeStyle = INK
      g.lineWidth = 10
      g.beginPath()
      g.moveTo(34, 62)
      g.lineTo(94, 62)
      g.stroke()
    }
  }
  return c
}

function drawMouth(kind: string) {
  const [c, g] = canvas(128, 64)
  g.lineCap = 'round'
  g.strokeStyle = INK
  g.fillStyle = '#5c1f2a'
  g.lineWidth = 9
  switch (kind) {
    case 'grin':
      g.beginPath()
      g.moveTo(26, 16)
      g.quadraticCurveTo(64, 70, 102, 16)
      g.closePath()
      g.fill()
      g.fillStyle = '#ffffff'
      g.fillRect(34, 16, 60, 9)
      g.fillStyle = '#ff7f95'
      g.beginPath()
      g.ellipse(64, 40, 16, 8, 0, 0, Math.PI * 2)
      g.fill()
      break
    case 'sing':
      g.beginPath()
      g.ellipse(64, 32, 16, 22, 0, 0, Math.PI * 2)
      g.fill()
      break
    case 'tongue':
      g.beginPath()
      g.arc(64, 6, 34, Math.PI * 0.2, Math.PI * 0.8)
      g.stroke()
      g.fillStyle = '#ff7f95'
      g.beginPath()
      g.ellipse(72, 44, 12, 14, 0, 0, Math.PI * 2)
      g.fill()
      break
    case 'smirk':
      g.beginPath()
      g.moveTo(40, 34)
      g.quadraticCurveTo(76, 44, 98, 20)
      g.stroke()
      break
    default:
      g.beginPath()
      g.arc(64, 4, 36, Math.PI * 0.22, Math.PI * 0.78)
      g.stroke()
  }
  return c
}

function drawBlush() {
  const [c, g] = canvas(64, 40)
  const grd = g.createRadialGradient(32, 20, 2, 32, 20, 30)
  grd.addColorStop(0, 'rgba(255,110,140,0.9)')
  grd.addColorStop(1, 'rgba(255,110,140,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 64, 40)
  return c
}

/** One repeating tile of the outfit fabric: the outfit colour with the chosen pattern in the accent. */
function drawFabric(base: THREE.Color, accent: THREE.Color, pattern: string, sequin: boolean) {
  const [c, g] = canvas(64, 64)
  g.fillStyle = `#${base.getHexString(THREE.SRGBColorSpace)}`
  g.fillRect(0, 0, 64, 64)
  g.fillStyle = `#${accent.getHexString(THREE.SRGBColorSpace)}`
  if (pattern === 'stripes') {
    g.fillRect(0, 0, 64, 14)
    g.fillRect(0, 32, 64, 14)
  } else if (pattern === 'dots') {
    for (const [x, y] of [
      [16, 16],
      [48, 48],
    ]) {
      g.beginPath()
      g.arc(x, y, 8, 0, Math.PI * 2)
      g.fill()
    }
  } else if (pattern === 'stars') {
    starPath(g, 20, 20, 11)
    g.fill()
    starPath(g, 50, 50, 8)
    g.fill()
  }
  if (sequin) {
    for (let y = 4; y < 64; y += 8)
      for (let x = (y / 8) % 2 ? 0 : 4; x < 64; x += 8) {
        g.fillStyle = `rgba(255,255,255,${0.18 + ((x * 7 + y * 13) % 5) * 0.08})`
        g.beginPath()
        g.arc(x, y, 2.4, 0, Math.PI * 2)
        g.fill()
      }
  }
  return c
}

function starPath(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 ? r * 0.45 : r
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
  }
  g.closePath()
}

/** What sits on the front of each outfit style, drawn over the fabric (transparent elsewhere). */
function drawOutfitFront(style: string, base: THREE.Color, accent: THREE.Color) {
  const [c, g] = canvas(128, 128)
  const ac = `#${accent.getHexString(THREE.SRGBColorSpace)}`
  const dark = `#${base.clone().multiplyScalar(0.62).getHexString(THREE.SRGBColorSpace)}`
  if (style === 'tee') {
    g.fillStyle = ac
    starPath(g, 64, 58, 26)
    g.fill()
  } else if (style === 'jacket') {
    g.fillStyle = ac // the top underneath
    g.beginPath()
    g.moveTo(44, 0)
    g.lineTo(84, 0)
    g.lineTo(74, 128)
    g.lineTo(54, 128)
    g.fill()
    g.fillStyle = dark // lapels
    g.beginPath()
    g.moveTo(30, 0)
    g.lineTo(44, 0)
    g.lineTo(58, 60)
    g.fill()
    g.beginPath()
    g.moveTo(98, 0)
    g.lineTo(84, 0)
    g.lineTo(70, 60)
    g.fill()
  } else if (style === 'hoodie') {
    g.strokeStyle = ac
    g.lineWidth = 6
    g.lineCap = 'round'
    for (const x of [52, 76]) {
      g.beginPath()
      g.moveTo(x, 4)
      g.lineTo(x, 46)
      g.stroke()
    }
    g.strokeStyle = dark
    g.lineWidth = 5
    g.strokeRect(22, 80, 84, 40) // front pocket
  } else if (style === 'dress') {
    g.fillStyle = ac
    g.fillRect(0, 104, 128, 24) // sash
    g.beginPath()
    g.arc(64, 116, 12, 0, Math.PI * 2)
    g.fill()
  } else if (style === 'tux') {
    g.fillStyle = '#f7f7f4' // shirt front
    g.beginPath()
    g.moveTo(36, 0)
    g.lineTo(92, 0)
    g.lineTo(64, 110)
    g.fill()
    g.fillStyle = ac // bow tie
    g.beginPath()
    g.moveTo(64, 14)
    g.lineTo(42, 2)
    g.lineTo(42, 28)
    g.closePath()
    g.moveTo(64, 14)
    g.lineTo(86, 2)
    g.lineTo(86, 28)
    g.closePath()
    g.fill()
    g.fillStyle = '#1b2430'
    for (const y of [44, 64, 84]) {
      g.beginPath()
      g.arc(64, y, 4, 0, Math.PI * 2)
      g.fill()
    }
  } else if (style === 'sequin') {
    g.fillStyle = ac
    starPath(g, 64, 50, 20)
    g.fill()
  }
  return c
}

/**
 * Star glasses or a party mask, drawn flat. Sizes are fractions of the picture's width:
 * eyes sit at ±ex from the middle with radius er; h is the picture's height.
 */
function drawSpecs(kind: string, colour: string, ex: number, er: number, h: number) {
  const W = 256
  const H = Math.round(W * h)
  const [c, g] = canvas(W, H)
  const cy = H / 2
  const xs = [W / 2 - ex * W, W / 2 + ex * W]
  const r = er * W
  if (kind === 'mask') {
    g.fillStyle = colour
    g.beginPath()
    g.moveTo(xs[0] - r * 1.9, cy - r * 0.9)
    g.quadraticCurveTo(W / 2, cy - r * 1.5, xs[1] + r * 1.9, cy - r * 0.9)
    g.lineTo(xs[1] + r * 1.6, cy + r * 1.1)
    g.quadraticCurveTo(W / 2, cy + r * 0.6, xs[0] - r * 1.6, cy + r * 1.1)
    g.closePath()
    g.fill()
    g.globalCompositeOperation = 'destination-out'
    for (const x of xs) {
      g.beginPath()
      g.ellipse(x, cy, r * 1.05, r * 0.9, 0, 0, Math.PI * 2)
      g.fill()
    }
    g.globalCompositeOperation = 'source-over'
    g.fillStyle = 'rgba(255,255,255,0.8)'
    for (const x of [xs[0] - r * 1.4, xs[1] + r * 1.4]) {
      g.beginPath()
      g.arc(x, cy - r * 0.6, r * 0.18, 0, Math.PI * 2)
      g.fill()
    }
    return c
  }
  g.strokeStyle = colour
  g.lineJoin = 'round'
  g.lineWidth = r * 0.28
  for (const x of xs) {
    starPath(g, x, cy, r * 1.45)
    g.stroke()
  }
  g.beginPath()
  g.moveTo(xs[0] + r * 0.9, cy - r * 0.35)
  g.quadraticCurveTo(W / 2, cy - r * 0.8, xs[1] - r * 0.9, cy - r * 0.35)
  g.stroke()
  return c
}
