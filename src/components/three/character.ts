import * as THREE from 'three'

import {
  DEFAULT_CHOICES,
  HAIR_COLOURS,
  OUTFIT_COLOURS,
  SKIN_TONES,
  SLIDER_MAX,
  type StarChoices,
} from '@/star/options'
import { BACKDROPS } from '@/star/StarPortrait'

/**
 * The child's star as a real 3D character, built from shapes in code so every
 * combination of picks works with no model files. It has joints (hips, spine, head,
 * shoulders, elbows, hips and knees) so it can pose and dance: see dances.ts.
 *
 * Units: the feet stand at y = 0 and the top of the head is at about y = 2.3.
 */

export type Look = Partial<StarChoices>

export const JOINTS = [
  'center',
  'hips',
  'spine',
  'head',
  'lSh',
  'rSh',
  'lEl',
  'rEl',
  'lHand',
  'rHand',
  'lHip',
  'rHip',
  'lKn',
  'rKn',
] as const
export type JointName = (typeof JOINTS)[number]

const INK = '#1b2430'
const PANTS = '#2f4566'
const HEAD_R = 0.52
/** Height of the body's centre (where cartwheels pivot) above the feet. */
export const CENTER_Y = 1.38
/** Body shape: a child's real proportions, about five and a half heads tall. */
const HEAD_SCALE = 0.475
const TORSO_SCALE: [number, number, number] = [0.74, 1, 0.66]
const ARM: [number, number, number] = [0.86, 1.32, 0.86]
const THIGH: [number, number, number] = [0.98, 1.55, 0.94]
const SHIN: [number, number, number] = [0.94, 1.75, 0.92]

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))
const slider = (n: number | undefined, d: number) => clamp01((n ?? d) / SLIDER_MAX)

function starShape(outer: number, inner: number, points = 5) {
  const s = new THREE.Shape()
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = (Math.PI / points) * i + Math.PI / 2
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  s.closePath()
  return s
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!] as const
}

/** The outfit fabric: plain, stars, stripes or dots in the sparkle colour. */
function fabric(base: string, accent: string, pattern: string) {
  const [c, g] = canvas(128, 128)
  g.fillStyle = base
  g.fillRect(0, 0, 128, 128)
  g.fillStyle = accent
  if (pattern === 'stripes') for (let y = 8; y < 128; y += 32) g.fillRect(0, y, 128, 12)
  if (pattern === 'dots' || pattern === 'sequin') {
    const r = pattern === 'sequin' ? 7 : 9
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        g.beginPath()
        g.arc(16 + x * 32 + (y % 2) * 16, 16 + y * 32, r, 0, Math.PI * 2)
        g.fill()
      }
  }
  if (pattern === 'stars')
    for (const [x, y] of [
      [32, 32],
      [96, 96],
      [96, 32],
      [32, 96],
    ] as const) {
      g.beginPath()
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 16 : 7
        const a = (Math.PI / 5) * i - Math.PI / 2
        g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
      }
      g.fill()
    }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/** A soft round glow, for the aura and the backdrop. */
function radial(inner: string, outer: string) {
  const [c, g] = canvas(128, 128)
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grd.addColorStop(0, inner)
  grd.addColorStop(0.55, outer)
  grd.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Little floating things: notes, hearts, bubbles, sparkles. */
function glyph(kind: string, colour: string) {
  const [c, g] = canvas(64, 64)
  g.fillStyle = colour
  g.strokeStyle = colour
  g.lineWidth = 5
  if (kind === 'notes') {
    g.beginPath()
    g.ellipse(22, 48, 11, 8, -0.4, 0, Math.PI * 2)
    g.fill()
    g.fillRect(29, 10, 5, 38)
    g.beginPath()
    g.moveTo(34, 10)
    g.quadraticCurveTo(52, 16, 50, 32)
    g.quadraticCurveTo(46, 22, 34, 22)
    g.fill()
  } else if (kind === 'hearts') {
    g.beginPath()
    g.moveTo(32, 54)
    g.bezierCurveTo(4, 36, 8, 8, 32, 22)
    g.bezierCurveTo(56, 8, 60, 36, 32, 54)
    g.fill()
  } else if (kind === 'bubbles') {
    g.globalAlpha = 0.9
    g.beginPath()
    g.arc(32, 32, 24, 0, Math.PI * 2)
    g.stroke()
    g.beginPath()
    g.arc(24, 22, 6, 0, Math.PI * 2)
    g.fill()
  } else if (kind === 'confetti') {
    g.fillRect(18, 24, 28, 14)
  } else {
    // sparkle
    g.beginPath()
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? 30 : 6
      const a = (Math.PI / 4) * i
      g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r)
    }
    g.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

type Kit = ReturnType<typeof makeKit>

function makeKit() {
  const textures: THREE.Texture[] = []
  const materials: THREE.Material[] = []
  const keep = <M extends THREE.Material>(m: M) => {
    materials.push(m)
    return m
  }
  // Standard (not physical) materials keep it smooth on phones; the studio's soft
  // reflections and rim lights do most of the work.
  type P = THREE.MeshStandardMaterialParameters
  /** Soft, slightly glossy surfaces, like an animated film. */
  const mat = (colour: string, extra: P = {}) =>
    keep(new THREE.MeshStandardMaterial({ color: colour, roughness: 0.55, ...extra }))
  const skinMat = (colour: string) =>
    keep(
      new THREE.MeshStandardMaterial({
        color: colour,
        roughness: 0.5,
        emissive: new THREE.Color(colour).multiplyScalar(0.07), // a little warmth, like light through skin
      }),
    )
  const clothMat = (colour: string, map: THREE.Texture | null = null) =>
    keep(new THREE.MeshStandardMaterial({ color: map ? '#ffffff' : colour, map, roughness: 0.78 }))
  const hairMat = (colour: string) =>
    keep(
      new THREE.MeshStandardMaterial({
        color: colour,
        roughness: 0.38,
        metalness: 0.05,
        side: THREE.DoubleSide,
      }),
    )
  /** Only the eyes get the extra-glossy (and costlier) coat. */
  const glossy = (colour: string, extra: THREE.MeshPhysicalMaterialParameters = {}) =>
    keep(
      new THREE.MeshPhysicalMaterial({
        color: colour,
        roughness: 0.25,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        ...extra,
      }),
    )
  const tex = <T extends THREE.Texture>(t: T) => {
    textures.push(t)
    return t
  }
  return { toon: mat, mat, skinMat, clothMat, hairMat, glossy, tex, textures, materials }
}

/** A mesh that casts no outline (kept as one helper so parts read the same). */
function part(_kit: Kit, geo: THREE.BufferGeometry, mat: THREE.Material, _outline = true) {
  return new THREE.Mesh(geo, mat)
}

/** A smooth limb: tapered from r1 at the top to r2 at the bottom, with round ends, hanging down from 0. */
function limb(r1: number, r2: number, len: number) {
  const pts: THREE.Vector2[] = []
  const n = 8
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * (Math.PI / 2)
    pts.push(new THREE.Vector2(Math.sin(a) * r2, -len - Math.cos(a) * r2 * 0.9))
  }
  for (let i = n; i >= 0; i--) {
    const a = (i / n) * (Math.PI / 2)
    pts.push(new THREE.Vector2(Math.sin(a) * r1, Math.cos(a) * r1 * 0.9))
  }
  // Lathe wants bottom to top.
  return new THREE.LatheGeometry(pts, 20)
}

/** Iris texture: a coloured ring, a lighter middle, a pupil and a soft top shadow. */
function irisTexture(colour: string, kind: string) {
  const [c, g] = canvas(128, 128)
  const base = new THREE.Color(colour)
  const dark = base.clone().multiplyScalar(0.45).getStyle()
  const light = base.clone().lerp(new THREE.Color('#ffffff'), 0.35).getStyle()
  const grd = g.createRadialGradient(64, 70, 6, 64, 64, 62)
  grd.addColorStop(0, light)
  grd.addColorStop(0.55, base.getStyle())
  grd.addColorStop(1, dark)
  g.fillStyle = grd
  g.beginPath()
  g.arc(64, 64, 62, 0, Math.PI * 2)
  g.fill()
  // Little streaks, like a real iris.
  g.strokeStyle = 'rgba(255,255,255,0.18)'
  g.lineWidth = 2
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2
    g.beginPath()
    g.moveTo(64 + Math.cos(a) * 26, 64 + Math.sin(a) * 26)
    g.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54)
    g.stroke()
  }
  g.fillStyle = '#120c0a'
  if (kind === 'starry') {
    g.beginPath()
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 36 : 15
      const a = (Math.PI / 5) * i - Math.PI / 2
      g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r)
    }
    g.fillStyle = '#fff3b0'
    g.fill()
  } else {
    g.beginPath()
    g.arc(64, 64, kind === 'sparkle' ? 30 : 26, 0, Math.PI * 2)
    g.fill()
  }
  // Shadow from the upper lid.
  const sh = g.createLinearGradient(0, 0, 0, 60)
  sh.addColorStop(0, 'rgba(0,0,0,0.45)')
  sh.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = sh
  g.beginPath()
  g.arc(64, 64, 62, 0, Math.PI * 2)
  g.fill()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Points an object (built pointing up +Y) along a direction. */
function pointAlong(o: THREE.Object3D, dir: THREE.Vector3) {
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())
}

/** A spot on a sphere: lat up from the middle, lon towards the star's left (+x). */
function onSphere(r: number, lat: number, lon: number) {
  return new THREE.Vector3(
    Math.sin(lon) * Math.cos(lat) * r,
    Math.sin(lat) * r,
    Math.cos(lon) * Math.cos(lat) * r,
  )
}

/** Places something flat on the face, facing out. */
function onFace(parent: THREE.Object3D, obj: THREE.Object3D, lat: number, lon: number, out = 0) {
  const pivot = new THREE.Group()
  pivot.rotation.set(-lat, lon, 0, 'YXZ')
  obj.position.z = HEAD_R + out
  pivot.add(obj)
  parent.add(pivot)
  return pivot
}

/** The torso's outline, bottom to top (radius, height). */
const TORSO: [number, number][] = [
  [0, -0.08],
  [0.27, -0.08],
  [0.3, -0.04],
  [0.3, 0.07],
  [0.34, 0.24],
  [0.355, 0.4],
  [0.29, 0.55],
  [0.15, 0.63],
  [0, 0.66],
]
function torsoRadius(y: number) {
  for (let i = 1; i < TORSO.length; i++) {
    const [r1, y1] = TORSO[i]
    const [r0, y0] = TORSO[i - 1]
    if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / Math.max(1e-6, y1 - y0)
  }
  return 0
}

export type Character = ReturnType<typeof buildCharacter>

export type BuildOptions = {
  /** Leave out the code-built body and face (a sculpted model is worn instead). */
  bodyless?: boolean
  /** With bodyless, still build the code hair (for styles the model has no hair for). */
  codeHair?: boolean
}

export function buildCharacter(given: Look, opts: BuildOptions = {}) {
  const look = { ...DEFAULT_CHOICES, ...given }
  const kit = makeKit()
  const skin = SKIN_TONES[look.skin] ?? SKIN_TONES[0]
  const hairC = HAIR_COLOURS[look.hairColour] ?? HAIR_COLOURS[0]
  /** Bolder, game-like colour: a touch more saturation, a touch less lightness. */
  const punch = (c: string) => {
    const col = new THREE.Color(c)
    const hsl = { h: 0, s: 0, l: 0 }
    col.getHSL(hsl)
    return col.setHSL(hsl.h, Math.min(1, hsl.s * 1.18), hsl.l * 0.94).getStyle()
  }
  const outfitC = punch(OUTFIT_COLOURS[look.outfit] ?? OUTFIT_COLOURS[0])
  const accentC = punch(OUTFIT_COLOURS[look.accent] ?? OUTFIT_COLOURS[4])
  const style = look.outfitStyle
  const eyeScale = 0.8 + slider(look.eyeSize, 2) * 0.5
  const blush = slider(look.blush, 2)
  const glow = slider(look.glow, 2)
  const stageKey = look.stage === 'auto' ? look.performerType : look.stage
  const [bgTop, bgBottom] = BACKDROPS[stageKey] ?? BACKDROPS.dancer
  const effect =
    look.effect === 'auto'
      ? (({ dancer: 'sparkle', singer: 'notes', actor: 'lights' } as Record<string, string>)[
          look.performerType
        ] ?? 'sparkle')
      : look.effect

  const skinMat = kit.skinMat(skin)
  const hairMat = kit.hairMat(hairC)
  const accentMat = kit.mat(accentC, { roughness: 0.4 })
  const inkMat = kit.mat(INK, { roughness: 0.45 })
  const whiteMat = kit.mat('#ffffff', { roughness: 0.5 })
  const pantsMat = kit.clothMat(PANTS)
  const pattern = style === 'sequin' ? 'sequin' : look.pattern
  const cloth = pattern === 'plain' ? null : kit.tex(fabric(outfitC, accentC, pattern))
  if (cloth) cloth.repeat.set(4, 2)
  const outfitMat =
    style === 'sequin'
      ? new THREE.MeshStandardMaterial({
          map: cloth,
          metalness: 0.55,
          roughness: 0.28,
          emissive: new THREE.Color(accentC),
          emissiveIntensity: 0.15,
        })
      : kit.clothMat(outfitC, cloth)
  const plainOutfit = kit.clothMat(outfitC)
  const gold = new THREE.MeshStandardMaterial({
    color: 0xfec96b,
    metalness: 0.75,
    roughness: 0.25,
    emissive: 0x5a3a00,
    emissiveIntensity: 0.35,
  })

  // ---------- skeleton ----------
  const root = new THREE.Group()
  const j = {} as Record<JointName, THREE.Group>
  const joint = (name: JointName, parent: THREE.Object3D, x: number, y: number, z = 0) => {
    const g = new THREE.Group()
    g.name = name
    g.position.set(x, y, z)
    parent.add(g)
    j[name] = g
    return g
  }
  joint('center', root, 0, CENTER_Y)
  joint('hips', j.center, 0, -0.38)
  joint('spine', j.hips, 0, 0)
  joint('lHip', j.hips, 0.105, -0.02)
  joint('rHip', j.hips, -0.105, -0.02)
  joint('lKn', j.lHip, 0, -0.3 * THIGH[1])
  joint('rKn', j.rHip, 0, -0.3 * THIGH[1])
  joint('lSh', j.spine, 0.225, 0.5)
  joint('rSh', j.spine, -0.225, 0.5)
  joint('lEl', j.lSh, 0, -0.27 * ARM[1])
  joint('rEl', j.rSh, 0, -0.27 * ARM[1])
  joint('lHand', j.lEl, 0, -0.25 * ARM[1])
  joint('rHand', j.rEl, 0, -0.25 * ARM[1])
  // Shape groups: they stretch the meshes, never the joints, so poses stay true.
  const shaped = (parent: THREE.Object3D, k: [number, number, number]) => {
    const g = new THREE.Group()
    g.scale.set(...k)
    parent.add(g)
    return g
  }
  const torsoShape = shaped(j.spine, TORSO_SCALE)
  const hipShape = shaped(j.hips, [0.76, 0.85, 0.7])
  const neck = new THREE.Group()
  neck.position.y = 0.6
  j.spine.add(neck)
  joint('head', neck, 0, 0.1)
  const skull = new THREE.Group() // the head's centre
  skull.position.y = 0.2
  skull.scale.setScalar(HEAD_SCALE)
  j.head.add(skull)

  /** Everything in the rig right now, so a section's new meshes can be taken out again. */
  const snapshot = () => {
    const seen = new Set<THREE.Object3D>()
    root.traverse((o) => seen.add(o))
    return seen
  }
  const dropSince = (before: Set<THREE.Object3D>) => {
    const added: THREE.Object3D[] = []
    root.traverse((o) => {
      if (!before.has(o) && (o as THREE.Mesh).isMesh) added.push(o)
    })
    for (const o of added) {
      o.removeFromParent()
      const m = o as THREE.Mesh
      m.geometry.dispose()
    }
  }
  const beforeBody = snapshot()

  // ---------- legs ----------
  const legMat = style === 'dress' ? skinMat : pantsMat
  const shoeMat = style === 'tux' ? inkMat : whiteMat
  for (const side of ['l', 'r'] as const) {
    const hip = j[`${side}Hip`]
    const knee = j[`${side}Kn`]
    shaped(hip, THIGH).add(new THREE.Mesh(limb(0.118, 0.095, 0.3), legMat))
    const shin = shaped(knee, SHIN)
    shin.add(new THREE.Mesh(new THREE.SphereGeometry(0.097, 16, 12), legMat))
    shin.add(new THREE.Mesh(limb(0.095, 0.078, 0.22), legMat))
    // Sneaker: a rounded body, a thick sole, a toe cap and laces.
    const shoe = new THREE.Group()
    shoe.position.set(0, -0.255 * SHIN[1] + 0.02, 0.04)
    shoe.scale.setScalar(1.06)
    knee.add(shoe)
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.13, 8, 16), shoeMat)
    upper.rotation.x = Math.PI / 2
    upper.scale.set(1.05, 1, 0.78)
    shoe.add(upper)
    const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.14, 6, 16), accentMat)
    sole.rotation.x = Math.PI / 2
    sole.scale.set(1.08, 1.02, 0.32)
    sole.position.y = -0.055
    shoe.add(sole)
    for (let i = 0; i < 3; i++) {
      const lace = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.07, 3, 6), accentMat)
      lace.rotation.z = Math.PI / 2
      lace.position.set(0, 0.06 - i * 0.012, 0.03 + i * 0.035)
      shoe.add(lace)
    }
  }
  const pelvis = part(
    kit,
    new THREE.SphereGeometry(0.29, 32, 20),
    style === 'dress' ? outfitMat : pantsMat,
  )
  pelvis.scale.set(1.05, 0.55, 0.85)
  pelvis.position.y = 0.03
  hipShape.add(pelvis)

  // ---------- body ----------
  const torsoGeo = new THREE.LatheGeometry(
    TORSO.map(([r, y]) => new THREE.Vector2(r, y)),
    40,
  )
  torsoGeo.computeVertexNormals()
  const torso = part(kit, torsoGeo, outfitMat)
  torsoShape.add(torso)
  /** Puts a detail on the front of the chest at height y. */
  const onChest = (o: THREE.Object3D, y: number, x = 0, out = 0.012) => {
    const r = torsoRadius(y)
    const z = Math.sqrt(Math.max(0, r * r - x * x))
    o.position.set(x, y, z + out)
    o.rotation.y = Math.asin(Math.min(1, x / Math.max(r, 1e-3)))
    torsoShape.add(o)
    return o
  }
  /**
   * Details painted on the front of the top (shirt fronts, lapels, pockets, a star),
   * on a thin shell that follows the body, so they bend with it like real cloth.
   */
  const W = 1.15 // half the width of the front, in radians around the body
  const yToV = (y: number) => {
    for (let i = 1; i < TORSO.length; i++) {
      const y0 = TORSO[i - 1][1]
      const y1 = TORSO[i][1]
      if (y <= y1 && y1 > y0) return (i - 1 + (y - y0) / (y1 - y0)) / (TORSO.length - 1)
    }
    return 1
  }
  const frontDecal = (
    draw: (g: CanvasRenderingContext2D, P: (x: number, y: number) => [number, number]) => void,
  ) => {
    const [c, g] = canvas(512, 512)
    const P = (x: number, y: number): [number, number] => {
      const r = Math.max(0.05, torsoRadius(y))
      const phi = Math.asin(Math.max(-1, Math.min(1, x / r)))
      return [((phi + W) / (2 * W)) * 512, (1 - yToV(y)) * 512]
    }
    draw(g, P)
    const t = kit.tex(new THREE.CanvasTexture(c))
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    const geo = new THREE.LatheGeometry(
      TORSO.map(([r, y]) => new THREE.Vector2(r * 1.012 + (r > 0 ? 0.002 : 0), y)),
      40,
      -W,
      W * 2,
    )
    const m = new THREE.Mesh(geo, kit.clothMat('#ffffff', t))
    const mat = m.material as THREE.MeshPhysicalMaterial
    mat.transparent = true
    mat.alphaTest = 0.4
    torsoShape.add(m)
    return m
  }
  const poly = (
    g: CanvasRenderingContext2D,
    P: (x: number, y: number) => [number, number],
    pts: [number, number][],
    fill: string,
  ) => {
    g.beginPath()
    pts.forEach(([x, y], i) => (i ? g.lineTo(...P(x, y)) : g.moveTo(...P(x, y))))
    g.closePath()
    g.fillStyle = fill
    g.fill()
  }
  const dot = (
    g: CanvasRenderingContext2D,
    P: (x: number, y: number) => [number, number],
    x: number,
    y: number,
    r: number,
    fill: string,
  ) => {
    const [cx, cy] = P(x, y)
    g.beginPath()
    g.arc(cx, cy, r, 0, Math.PI * 2)
    g.fillStyle = fill
    g.fill()
  }
  const shirtFront = (
    g: CanvasRenderingContext2D,
    P: (x: number, y: number) => [number, number],
    lapel: string,
    deep: number,
  ) => {
    poly(
      g,
      P,
      [
        [-0.12, 0.63],
        [0.12, 0.63],
        [0, deep],
      ],
      '#f7f7f2',
    )
    for (const s of [-1, 1])
      poly(
        g,
        P,
        [
          [s * 0.12, 0.63],
          [s * 0.21, 0.5],
          [s * 0.05, deep + 0.06],
          [0, deep],
        ],
        lapel,
      )
  }

  let skirt: THREE.Object3D | null = null
  switch (style) {
    case 'tee': {
      frontDecal((g, P) => {
        const [cx, cy] = P(0, 0.34)
        g.beginPath()
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 44 : 19
          const a = (Math.PI / 5) * i - Math.PI / 2
          g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.5)
        }
        g.fillStyle = accentC
        g.fill()
      })
      break
    }
    case 'jacket': {
      frontDecal((g, P) => {
        shirtFront(g, P, accentC, 0.26)
        g.strokeStyle = 'rgba(0,0,0,0.35)'
        g.lineWidth = 4
        g.beginPath()
        g.moveTo(...P(0, 0.26))
        g.lineTo(...P(0, -0.08))
        g.stroke()
        for (const y of [0.16, 0.04]) dot(g, P, 0.025, y, 9, INK)
      })
      break
    }
    case 'hoodie': {
      const hood = part(kit, new THREE.TorusGeometry(0.2, 0.08, 10, 20), plainOutfit)
      hood.position.set(0, 0.6, -0.14)
      hood.rotation.x = -0.9
      torsoShape.add(hood)
      frontDecal((g, P) => {
        poly(
          g,
          P,
          [
            [-0.15, 0.22],
            [0.15, 0.22],
            [0.2, 0.02],
            [-0.2, 0.02],
          ],
          accentC,
        )
        g.strokeStyle = 'rgba(0,0,0,0.25)'
        g.lineWidth = 4
        g.stroke()
        g.strokeStyle = '#ffffff'
        g.lineWidth = 7
        g.lineCap = 'round'
        for (const x of [-0.06, 0.06]) {
          g.beginPath()
          g.moveTo(...P(x, 0.6))
          g.lineTo(...P(x * 1.1, 0.4))
          g.stroke()
          dot(g, P, x * 1.1, 0.39, 8, accentC)
        }
      })
      break
    }
    case 'dress': {
      const geo = new THREE.CylinderGeometry(0.31, 0.62, 0.46, 32, 1, true)
      skirt = part(
        kit,
        geo,
        kit.toon(cloth ? '#ffffff' : outfitC, { map: cloth, side: THREE.DoubleSide }),
      )
      skirt.position.y = -0.1
      hipShape.add(skirt)
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 8, 40), accentMat)
      trim.rotation.x = Math.PI / 2
      trim.position.y = -0.23
      skirt.add(trim)
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.315, 0.035, 8, 32), accentMat)
      band.rotation.x = Math.PI / 2
      band.position.y = 0.05
      torsoShape.add(band)
      break
    }
    case 'tux': {
      frontDecal((g, P) => {
        shirtFront(g, P, INK, 0.18)
        for (const y of [0.42, 0.33, 0.24]) dot(g, P, 0, y, 7, INK)
      })
      const bow = new THREE.Group()
      for (const s of [1, -1]) {
        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 10), accentMat)
        wing.rotation.z = (s * Math.PI) / 2
        wing.position.x = s * 0.05
        bow.add(wing)
      }
      bow.add(new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), accentMat))
      onChest(bow, 0.58, 0, 0.03)
      break
    }
    case 'sequin':
      break
  }

  // ---------- arms ----------
  const longSleeves = style === 'jacket' || style === 'hoodie' || style === 'tux'
  const upperMat = style === 'dress' || style === 'sequin' ? skinMat : plainOutfit
  const lowerMat = longSleeves ? plainOutfit : skinMat
  for (const side of ['l', 'r'] as const) {
    const sh = j[`${side}Sh`]
    const el = j[`${side}El`]
    const upperArm = shaped(sh, ARM)
    sh.add(new THREE.Mesh(new THREE.SphereGeometry(0.092 * ARM[0], 18, 14), upperMat))
    upperArm.add(new THREE.Mesh(limb(0.086, 0.07, 0.25), upperMat))
    if (style === 'tee') {
      const sleeve = new THREE.Mesh(limb(0.112, 0.102, 0.11), plainOutfit)
      sleeve.position.y = 0.01
      upperArm.add(sleeve)
    }
    if (style === 'dress') {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 14), accentMat)
      puff.scale.set(0.7, 0.6, 0.7)
      sh.add(puff)
    }
    const foreArm = shaped(el, ARM)
    el.add(new THREE.Mesh(new THREE.SphereGeometry(0.071 * ARM[0], 14, 10), lowerMat))
    foreArm.add(new THREE.Mesh(limb(0.07, 0.058, 0.2), lowerMat))
    if (longSleeves) {
      const cuff = new THREE.Mesh(
        new THREE.TorusGeometry(0.064, 0.02, 8, 20),
        style === 'tux' ? whiteMat : accentMat,
      )
      cuff.rotation.x = Math.PI / 2
      cuff.position.y = -0.2
      foreArm.add(cuff)
    }
    // A soft mitten hand with a thumb.
    const handJ = shaped(j[`${side}Hand`], [0.9, 0.9, 0.9])
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.08, 18, 14), skinMat)
    palm.scale.set(0.9, 1.08, 0.72)
    palm.position.y = -0.02
    handJ.add(palm)
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.04, 4, 8), skinMat)
    thumb.position.set(side === 'l' ? -0.055 : 0.055, 0.0, 0.035)
    thumb.rotation.z = side === 'l' ? -0.6 : 0.6
    handJ.add(thumb)
    // Four chunky fingers, slightly curled, so the hands read clearly from a distance.
    for (let f = 0; f < 4; f++) {
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.045, 4, 8), skinMat)
      finger.position.set((f - 1.5) * 0.032, -0.1, 0.006)
      finger.rotation.x = 0.28
      finger.scale.z = 0.9
      handJ.add(finger)
    }
  }

  // ---------- head ----------
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.2, 20), skinMat)
  neckMesh.position.y = 0.07
  neck.add(neckMesh)
  // A rounder, softer head than a ball: full cheeks and a small chin.
  const headGeo = new THREE.SphereGeometry(HEAD_R, 48, 36)
  {
    const pos = headGeo.attributes.position
    const v = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
      const ny = v.y / HEAD_R
      const nz = v.z / HEAD_R
      const nx = v.x / HEAD_R
      // Chin: lower front comes down and forward a touch.
      const chin = Math.max(0, -ny) * Math.max(0, nz)
      v.y -= chin * 0.12
      v.z += chin * 0.02
      // Cheeks: lower sides puff out.
      const cheek = Math.max(0, -ny + 0.2) * Math.max(0, nz) * Math.abs(nx)
      v.x += Math.sign(nx) * cheek * 0.05
      // Back of the head slightly flatter.
      if (nz < -0.3) v.z *= 0.96
      pos.setXYZ(i, v.x, v.y, v.z)
    }
    headGeo.computeVertexNormals()
  }
  const headMesh = new THREE.Mesh(headGeo, skinMat)
  headMesh.scale.set(0.94, 1.12, 0.98)
  skull.add(headMesh)
  for (const s of [1, -1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), skinMat)
    ear.scale.set(0.55, 1, 0.8)
    ear.position.set(s * 0.535, -0.05, -0.02)
    skull.add(ear)
  }
  const face = new THREE.Group()
  skull.add(face)
  // A small button nose.
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 12), skinMat)
  nose.scale.set(1.25, 0.85, 0.7)
  onFace(face, nose, -0.16, 0, -0.012)
  const bridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.08, 4, 8), skinMat)
  bridge.scale.set(1, 1, 0.6)
  onFace(face, bridge, -0.06, 0, -0.016)

  const masked = look.accessory === 'mask'
  const eyeOut = masked ? 0.03 : -0.012
  const eyeR = 0.092 * eyeScale
  const eyeLat = 0.0
  const eyeLon = 0.33
  const funHair = look.hairColour >= 4
  const irisC = funHair ? hairC : ['#6b4226', '#4a7a3e', '#3a6ea5', '#6b4226'][look.skin % 4]
  const irisTex = kit.tex(irisTexture(irisC, look.eyes))
  const sclera = kit.glossy('#fbfbfb', { roughness: 0.18 })
  const irisMat = kit.mat('#ffffff', {
    map: irisTex,
    roughness: 0.7,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: irisTex,
    emissiveIntensity: 0.22,
  })
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff })
  const lashMat = kit.mat('#1a1210', { roughness: 0.5 })

  const openEye = (sparkly: boolean) => {
    const g = new THREE.Group()
    const ball = new THREE.Mesh(new THREE.SphereGeometry(eyeR, 32, 24), sclera)
    ball.scale.set(0.8, 1, 0.42)
    g.add(ball)
    const iris = new THREE.Mesh(new THREE.CircleGeometry(eyeR * 0.66, 40), irisMat)
    iris.scale.set(1, 1.1, 1)
    iris.position.set(0, -eyeR * 0.06, eyeR * 0.42 + 0.002)
    g.add(iris)
    const big = new THREE.Mesh(
      new THREE.CircleGeometry(eyeR * (sparkly ? 0.26 : 0.2), 20),
      shineMat,
    )
    big.position.set(eyeR * 0.24, eyeR * 0.26, eyeR * 0.42 + 0.005)
    g.add(big)
    const small = new THREE.Mesh(new THREE.CircleGeometry(eyeR * 0.1, 14), shineMat)
    small.position.set(-eyeR * 0.22, -eyeR * 0.3, eyeR * 0.42 + 0.005)
    g.add(small)
    if (sparkly) {
      const star = new THREE.Mesh(
        new THREE.ShapeGeometry(starShape(eyeR * 0.16, eyeR * 0.06, 4)),
        shineMat,
      )
      star.position.set(-eyeR * 0.28, eyeR * 0.18, eyeR * 0.42 + 0.006)
      g.add(star)
    }
    // Upper lash line with a little flick at the outside.
    const lash = new THREE.Mesh(
      new THREE.TorusGeometry(eyeR * 0.82, eyeR * 0.05, 8, 24, Math.PI * 0.82),
      lashMat,
    )
    lash.rotation.z = Math.PI * 0.09
    lash.position.z = eyeR * 0.2
    lash.scale.set(1, 1.18, 1)
    g.add(lash)
    return g
  }
  const closedEye = () => {
    const m = new THREE.Mesh(
      new THREE.TorusGeometry(eyeR * 0.72, eyeR * 0.11, 8, 24, Math.PI),
      lashMat,
    )
    m.position.set(0, -eyeR * 0.25, 0.012)
    return m
  }
  const makeEye = (left: boolean) => {
    switch (look.eyes) {
      case 'sparkle':
        return openEye(true)
      case 'happy':
        return closedEye()
      case 'wink':
        return left ? closedEye() : openEye(false)
      case 'sleepy': {
        const g = openEye(false)
        const lid = new THREE.Mesh(
          new THREE.SphereGeometry(eyeR * 1.04, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
          skinMat,
        )
        lid.scale.set(0.84, 1, 0.46)
        lid.rotation.x = 0.55
        g.add(lid)
        return g
      }
      default:
        return openEye(false)
    }
  }
  const eyes: THREE.Object3D[] = []
  const blushTex = kit.tex(radial('rgba(255,120,140,0.9)', 'rgba(255,140,160,0.35)'))
  for (const s of [1, -1]) {
    const e = makeEye(s === 1)
    onFace(face, e, eyeLat, s * eyeLon, eyeOut)
    eyes.push(e)
    // Eyebrows: soft and slightly arched.
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.09, 4, 10), kit.hairMat(hairC))
    brow.rotation.z = Math.PI / 2 + s * 0.16
    brow.scale.set(1, 1, 0.55)
    onFace(face, brow, 0.17 + eyeR * 0.75, s * (eyeLon + 0.02), 0.0)
    // Cheeks.
    if (blush > 0) {
      const cheek = new THREE.Mesh(
        new THREE.CircleGeometry(0.1, 24),
        new THREE.MeshBasicMaterial({
          map: blushTex,
          transparent: true,
          opacity: 0.25 + blush * 0.6,
          depthWrite: false,
        }),
      )
      cheek.scale.set(1.25, 0.8, 1)
      onFace(face, cheek, -0.2, s * 0.5, 0.012)
    }
  }

  const lipMat = kit.mat('#8a3442', { roughness: 0.35 })
  const mouth = new THREE.Group()
  switch (look.mouth) {
    case 'grin': {
      const m = new THREE.Mesh(
        new THREE.CircleGeometry(0.11, 20, Math.PI, Math.PI),
        kit.toon('#5c1f2a'),
      )
      mouth.add(m)
      const teeth = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.03), whiteMat)
      teeth.position.set(0, -0.016, 0.002)
      mouth.add(teeth)
      const tongue = new THREE.Mesh(
        new THREE.CircleGeometry(0.05, 14, Math.PI, Math.PI),
        kit.toon('#ff7f95'),
      )
      tongue.position.set(0, -0.06, 0.003)
      tongue.scale.y = -0.6
      mouth.add(tongue)
      break
    }
    case 'sing': {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), kit.toon('#5c1f2a'))
      m.scale.set(0.9, 1.2, 0.3)
      mouth.add(m)
      break
    }
    case 'tongue': {
      mouth.add(
        new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.016, 6, 16, Math.PI), lipMat).rotateZ(
          Math.PI,
        ),
      )
      const t = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), kit.toon('#ff7f95'))
      t.scale.set(1, 1.1, 0.4)
      t.position.set(0.02, -0.1, 0)
      mouth.add(t)
      break
    }
    case 'smirk': {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 6, 16, Math.PI * 0.7), lipMat)
      m.rotation.z = Math.PI * 1.15
      m.position.x = 0.03
      mouth.add(m)
      break
    }
    default:
      mouth.add(
        new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.017, 6, 16, Math.PI), lipMat).rotateZ(
          Math.PI,
        ),
      )
  }
  mouth.scale.setScalar(1.2)
  onFace(face, mouth, -0.34, 0, 0.012)

  if (opts.bodyless) {
    dropSince(beforeBody)
    eyes.length = 0
    skirt = null
  }
  const beforeHair = snapshot()

  // ---------- hair ----------
  const cap = part(
    kit,
    new THREE.SphereGeometry(0.565, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hairMat,
  )
  cap.rotation.x = -0.42
  cap.position.y = 0.03
  cap.scale.set(1.03, 1, 1)
  skull.add(cap)
  const blob = (
    r: number,
    lat: number,
    lon: number,
    dist = 0.53,
    scale?: [number, number, number],
  ) => {
    const m = part(kit, new THREE.SphereGeometry(r, 14, 10), hairMat)
    m.position.copy(onSphere(dist, lat, lon))
    if (scale) m.scale.set(...scale)
    skull.add(m)
    return m
  }
  const fringe = () => {
    for (const lon of [-0.38, -0.12, 0.14, 0.4]) blob(0.13, 0.62, lon, 0.5, [1, 0.8, 0.7])
  }
  const shell = (bottom: number) => {
    // Hair around the sides and back, open at the face.
    const gap = 0.78
    const g = new THREE.SphereGeometry(
      0.595,
      32,
      16,
      Math.PI / 2 + gap,
      Math.PI * 2 - gap * 2,
      0.2,
      bottom,
    )
    const m = part(kit, g, hairMat)
    skull.add(m)
    return m
  }
  let tail: THREE.Object3D | null = null
  const sways: THREE.Object3D[] = []
  switch (look.hairStyle) {
    case 'short':
      fringe()
      break
    case 'curly':
      for (let i = 0; i < 18; i++) {
        const lat = 0.25 + (i % 3) * 0.38
        const lon = (i / 18) * Math.PI * 2
        if (lat < 0.7 && Math.abs(Math.atan2(Math.sin(lon), Math.cos(lon))) < 1.0) continue
        blob(0.17, lat, lon, 0.55)
      }
      for (const lon of [-0.35, 0, 0.35]) blob(0.14, 0.7, lon, 0.5)
      for (const s of [1, -1]) blob(0.15, -0.15, s * 1.45, 0.52)
      break
    case 'long': {
      shell(Math.PI * 0.55)
      const drape = part(
        kit,
        new THREE.CylinderGeometry(0.5, 0.6, 0.9, 28, 1, true, 1.0, Math.PI * 2 - 2.0),
        hairMat,
      )
      drape.position.y = -0.4
      skull.add(drape)
      sways.push(drape)
      fringe()
      break
    }
    case 'bun': {
      fringe()
      const bun = blob(0.22, 1.25, Math.PI, 0.62)
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 8, 20), accentMat)
      band.position.copy(onSphere(0.55, 1.2, Math.PI))
      pointAlong(band, band.position.clone())
      band.rotateX(Math.PI / 2)
      skull.add(band)
      sways.push(bun)
      break
    }
    case 'pigtails':
      fringe()
      for (const s of [1, -1]) {
        const g = new THREE.Group()
        g.position.set(s * 0.5, 0.16, -0.12)
        g.rotation.z = s * 0.4
        const t = part(kit, new THREE.CapsuleGeometry(0.105, 0.3, 8, 16), hairMat)
        t.scale.set(1, 1, 0.85)
        t.position.y = -0.22
        g.add(t)
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 6, 16), accentMat)
        band.rotation.x = Math.PI / 2
        band.position.y = -0.04
        g.add(band)
        skull.add(g)
        sways.push(g)
      }
      break
    case 'spiky':
      for (let i = 0; i < 11; i++) {
        const lat = 0.55 + (i % 2) * 0.45
        const lon = -1.6 + (i / 10) * 3.2 + Math.PI * (i % 2) * 0
        const cone = part(kit, new THREE.ConeGeometry(0.13, 0.34, 10), hairMat)
        const dir = onSphere(1, lat, lon)
        cone.position.copy(dir.clone().multiplyScalar(0.52))
        pointAlong(cone, dir)
        skull.add(cone)
      }
      for (const lon of [Math.PI, Math.PI - 0.7, Math.PI + 0.7]) {
        const cone = part(kit, new THREE.ConeGeometry(0.13, 0.32, 10), hairMat)
        const dir = onSphere(1, 0.6, lon)
        cone.position.copy(dir.clone().multiplyScalar(0.5))
        pointAlong(cone, dir)
        skull.add(cone)
      }
      break
    case 'afro':
      for (let i = 0; i < 26; i++) {
        const lat = 0.1 + (i % 4) * 0.33
        const lon = (i / 26) * Math.PI * 2 * 3
        const wrapped = Math.abs(Math.atan2(Math.sin(lon), Math.cos(lon)))
        if (lat < 0.6 && wrapped < 1.15) continue
        blob(0.26, lat, lon, 0.6)
      }
      blob(0.32, 1.45, 0, 0.62)
      for (const lon of [-0.45, 0, 0.45]) blob(0.2, 0.78, lon, 0.55)
      break
    case 'ponytail': {
      fringe()
      const g = new THREE.Group()
      g.position.copy(onSphere(0.55, 0.55, Math.PI))
      g.rotation.x = 0.35
      const t = part(kit, new THREE.CapsuleGeometry(0.13, 0.42, 6, 12), hairMat)
      t.position.set(0, -0.3, -0.12)
      t.rotation.x = 0.35
      g.add(t)
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 6, 16), accentMat)
      band.rotation.x = Math.PI / 2 + 0.4
      g.add(band)
      skull.add(g)
      tail = g
      break
    }
    case 'bob':
      shell(Math.PI * 0.6)
      fringe()
      break
    default:
      fringe()
  }

  if (opts.bodyless && !opts.codeHair) {
    dropSince(beforeHair)
    sways.length = 0
    tail = null
  }

  // ---------- accessories ----------
  let mic: THREE.Object3D | null = null
  // Hats sit on top of big hair.
  const hatLift =
    look.hairStyle === 'afro'
      ? 0.42
      : look.hairStyle === 'curly' || look.hairStyle === 'spiky'
        ? 0.1
        : 0
  switch (look.accessory) {
    case 'mic': {
      const g = new THREE.Group()
      const handle = part(kit, new THREE.CylinderGeometry(0.03, 0.025, 0.24, 10), inkMat)
      handle.position.y = 0.06
      g.add(handle)
      const grille = part(
        kit,
        new THREE.SphereGeometry(0.07, 14, 10),
        new THREE.MeshStandardMaterial({ color: 0xd9dde3, metalness: 0.8, roughness: 0.3 }),
      )
      grille.position.y = 0.2
      g.add(grille)
      g.position.set(0, 0, 0.04)
      g.rotation.x = -0.2
      j.rHand.add(g)
      mic = g
      break
    }
    case 'tophat': {
      const g = new THREE.Group()
      g.add(part(kit, new THREE.CylinderGeometry(0.27, 0.3, 0.44, 24), inkMat).translateY(0.24))
      g.add(part(kit, new THREE.CylinderGeometry(0.47, 0.47, 0.04, 32), inkMat))
      g.add(
        new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.305, 0.08, 24), accentMat).translateY(
          0.08,
        ),
      )
      g.position.set(0.05, 0.47 + hatLift, -0.02)
      g.rotation.set(-0.12, 0, -0.14)
      skull.add(g)
      break
    }
    case 'crown': {
      const g = new THREE.Group()
      g.add(part(kit, new THREE.CylinderGeometry(0.3, 0.27, 0.16, 28, 1, true), gold))
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 8), gold)
        spike.position.set(Math.sin(a) * 0.29, 0.14, Math.cos(a) * 0.29)
        g.add(spike)
        const gem = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), accentMat)
        gem.position.set(Math.sin(a) * 0.31, 0.0, Math.cos(a) * 0.31)
        g.add(gem)
      }
      g.position.set(0, 0.5 + hatLift, -0.04)
      g.rotation.x = -0.15
      skull.add(g)
      break
    }
    case 'headphones': {
      const band = part(kit, new THREE.TorusGeometry(0.6, 0.04, 8, 32, Math.PI), inkMat)
      band.position.y = 0.02
      skull.add(band)
      for (const s of [1, -1]) {
        const cup = part(kit, new THREE.CylinderGeometry(0.15, 0.15, 0.1, 20), accentMat)
        cup.rotation.z = Math.PI / 2
        cup.position.set(s * 0.58, 0.0, 0)
        skull.add(cup)
      }
      break
    }
    case 'bow': {
      const g = new THREE.Group()
      for (const s of [1, -1]) {
        const wing = part(kit, new THREE.ConeGeometry(0.11, 0.2, 12), accentMat)
        wing.rotation.z = (s * Math.PI) / 2
        wing.position.x = s * 0.1
        g.add(wing)
      }
      g.add(part(kit, new THREE.SphereGeometry(0.055, 10, 8), accentMat))
      g.position.copy(onSphere(0.6, 0.85, 0.55))
      g.rotation.set(0, 0.5, -0.3)
      skull.add(g)
      break
    }
    case 'glasses': {
      const ring = starShape(eyeR * 1.9, eyeR * 0.95)
      ring.holes.push(starShape(eyeR * 1.35, eyeR * 0.6))
      const geo = new THREE.ExtrudeGeometry(ring, { depth: 0.025, bevelEnabled: false })
      for (const s of [1, -1]) {
        const frame = new THREE.Mesh(geo, accentMat)
        onFace(face, frame, eyeLat, s * eyeLon, 0.06)
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.025), accentMat)
      onFace(face, bridge, eyeLat + 0.04, 0, 0.06)
      break
    }
    case 'cap': {
      const dome = part(
        kit,
        new THREE.SphereGeometry(0.585, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.4),
        accentMat,
      )
      dome.rotation.x = -0.25
      dome.position.y = 0.04
      skull.add(dome)
      const visor = part(
        kit,
        new THREE.CylinderGeometry(0.36, 0.36, 0.03, 24, 1, false, -Math.PI / 2, Math.PI),
        accentMat,
      )
      visor.position.set(0, 0.32, 0.36)
      visor.rotation.x = 0.18
      skull.add(visor)
      break
    }
    case 'flower': {
      const g = new THREE.Group()
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2
        const petal = part(kit, new THREE.SphereGeometry(0.065, 10, 8), kit.toon('#ef7fb0'))
        petal.position.set(Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0)
        petal.scale.z = 0.5
        g.add(petal)
      }
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), kit.toon('#fec96b')))
      onFace(skull, g, 0.5, -0.95, 0.06)
      break
    }
    case 'mask': {
      const band = part(
        kit,
        new THREE.CylinderGeometry(0.548, 0.548, 0.2, 32, 1, true, -1.2, 2.4),
        kit.toon(accentC, { side: THREE.DoubleSide }),
      )
      band.position.y = Math.sin(eyeLat) * HEAD_R
      skull.add(band)
      const tie = new THREE.Mesh(
        new THREE.CylinderGeometry(0.552, 0.552, 0.05, 32, 1, true, 1.2, Math.PI * 2 - 2.4),
        kit.toon(accentC, { side: THREE.DoubleSide }),
      )
      tie.position.y = band.position.y
      skull.add(tie)
      break
    }
  }

  // ---------- glow, backdrop and floating effects ----------
  const extras = new THREE.Group()
  root.add(extras)
  const backdrop = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: kit.tex(radial(bgTop, bgBottom)),
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    }),
  )
  backdrop.scale.set(4.4, 4.4, 1)
  backdrop.position.set(0, 1.3, -1.6)
  backdrop.renderOrder = -2
  const aura = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: kit.tex(radial(accentC, accentC)),
      transparent: true,
      opacity: glow * 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  aura.scale.set(3.2, 3.6, 1)
  aura.position.set(0, 1.2, -0.7)
  aura.renderOrder = -1
  aura.visible = glow > 0

  type Floater = { s: THREE.Sprite; a: number; r: number; y: number; speed: number; size: number }
  const floaters: Floater[] = []
  const beams: THREE.Mesh[] = []
  if (effect === 'lights') {
    for (const s of [1, -1]) {
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(0.9, 3.4, 24, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xfff3d6,
          transparent: true,
          opacity: 0.1 + glow * 0.08,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        }),
      )
      beam.position.set(s * 0.9, 2.2, -0.4)
      beam.rotation.z = s * 0.35
      extras.add(beam)
      beams.push(beam)
    }
  } else {
    const colours =
      effect === 'hearts'
        ? ['#ff8fab', '#ef7fb0', '#ffb3c6']
        : effect === 'confetti'
          ? ['#fec96b', '#65bc7b', '#3fa9cc', '#ef7fb0', '#ffffff']
          : effect === 'notes'
            ? ['#fff7d6', '#fec96b']
            : ['#fff7d6', '#fec96b', '#ffffff']
    const count = effect === 'confetti' ? 14 : 8
    for (let i = 0; i < count; i++) {
      const map = kit.tex(glyph(effect, colours[i % colours.length]))
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }),
      )
      const size = effect === 'confetti' ? 0.13 : 0.15 + (i % 3) * 0.04
      s.scale.set(size, size, 1)
      extras.add(s)
      floaters.push({
        s,
        a: (i / count) * Math.PI * 2,
        r: 0.95 + (i % 3) * 0.18,
        y: 0.4 + ((i * 0.37) % 1.6),
        speed: 0.25 + (i % 4) * 0.08,
        size,
      })
    }
  }

  // A heart that pops out for the finger-heart move.
  const heart = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: kit.tex(glyph('hearts', '#ff5d8f')),
      transparent: true,
      depthWrite: false,
    }),
  )
  heart.visible = false
  root.add(heart)

  return {
    root,
    joints: j,
    look,
    /** The head's centre and scale, where hats and glasses sit. */
    skull,
    neck,
    /** Height of the centre joint when standing; a worn model moves it. */
    centerY: CENTER_Y,
    /** Called after each pose update; a worn model copies the pose to its skeleton here. */
    sync: null as null | (() => void),
    bodyless: !!opts.bodyless,
    /** Things that move on their own. */
    parts: {
      eyes,
      skirt,
      tail,
      sways,
      mic,
      floaters,
      beams,
      aura,
      heart,
      outfitMat,
      glow,
      sequin: style === 'sequin',
    },
    hasMic: look.accessory === 'mic',
    dispose() {
      root.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        const mat = m.material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
        else mat?.dispose()
      })
      kit.textures.forEach((t) => t.dispose())
    },
  }
}
