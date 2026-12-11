import * as THREE from 'three'

import { DEFAULT_CHOICES, HAIR_COLOURS, OUTFIT_COLOURS, SKIN_TONES, SLIDER_MAX, type StarChoices } from '@/star/options'
import { BACKDROPS } from '@/star/StarPortrait'

/**
 * The child's star as a real 3D character, built from shapes in code so every
 * combination of picks works with no model files. It has joints (hips, spine, head,
 * shoulders, elbows, hips and knees) so it can pose and dance: see dances.ts.
 *
 * Units: the feet stand at y = 0 and the top of the head is at about y = 2.3.
 */

export type Look = Partial<StarChoices>

export const JOINTS = ['center', 'hips', 'spine', 'head', 'lSh', 'rSh', 'lEl', 'rEl', 'lHand', 'rHand', 'lHip', 'rHip', 'lKn', 'rKn'] as const
export type JointName = (typeof JOINTS)[number]

const INK = '#1b2430'
const PANTS = '#26323e'
const HEAD_R = 0.52
const CENTER_Y = 1.0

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
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      g.beginPath()
      g.arc(16 + x * 32 + (y % 2) * 16, 16 + y * 32, r, 0, Math.PI * 2)
      g.fill()
    }
  }
  if (pattern === 'stars')
    for (const [x, y] of [[32, 32], [96, 96], [96, 32], [32, 96]] as const) {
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
  const ramp = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat)
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter
  ramp.needsUpdate = true
  const outline = new THREE.ShaderMaterial({
    uniforms: { thickness: { value: 0.016 }, colour: { value: new THREE.Color(INK) } },
    vertexShader: /* glsl */ `
      uniform float thickness;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * thickness, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 colour;
      void main() { gl_FragColor = vec4(colour, 1.0); }`,
    side: THREE.BackSide,
  })
  const textures: THREE.Texture[] = [ramp]
  const toon = (colour: string, extra: THREE.MeshToonMaterialParameters = {}) =>
    new THREE.MeshToonMaterial({ color: colour, gradientMap: ramp, ...extra })
  const tex = <T extends THREE.Texture>(t: T) => {
    textures.push(t)
    return t
  }
  return { ramp, outline, toon, tex, textures }
}

/** A mesh with a cartoon outline. */
function part(kit: Kit, geo: THREE.BufferGeometry, mat: THREE.Material, outline = true) {
  const m = new THREE.Mesh(geo, mat)
  if (outline) m.add(new THREE.Mesh(geo, kit.outline))
  return m
}

/** Points an object (built pointing up +Y) along a direction. */
function pointAlong(o: THREE.Object3D, dir: THREE.Vector3) {
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())
}

/** A spot on a sphere: lat up from the middle, lon towards the star's left (+x). */
function onSphere(r: number, lat: number, lon: number) {
  return new THREE.Vector3(Math.sin(lon) * Math.cos(lat) * r, Math.sin(lat) * r, Math.cos(lon) * Math.cos(lat) * r)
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
  [0, 0],
  [0.27, 0],
  [0.32, 0.07],
  [0.33, 0.2],
  [0.31, 0.4],
  [0.26, 0.55],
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

export function buildCharacter(given: Look) {
  const look = { ...DEFAULT_CHOICES, ...given }
  const kit = makeKit()
  const skin = SKIN_TONES[look.skin] ?? SKIN_TONES[0]
  const hairC = HAIR_COLOURS[look.hairColour] ?? HAIR_COLOURS[0]
  const outfitC = OUTFIT_COLOURS[look.outfit] ?? OUTFIT_COLOURS[0]
  const accentC = OUTFIT_COLOURS[look.accent] ?? OUTFIT_COLOURS[4]
  const style = look.outfitStyle
  const eyeScale = 0.8 + slider(look.eyeSize, 2) * 0.5
  const blush = slider(look.blush, 2)
  const glow = slider(look.glow, 2)
  const stageKey = look.stage === 'auto' ? look.performerType : look.stage
  const [bgTop, bgBottom] = BACKDROPS[stageKey] ?? BACKDROPS.dancer
  const effect =
    look.effect === 'auto' ? ({ dancer: 'sparkle', singer: 'notes', actor: 'lights' } as Record<string, string>)[look.performerType] ?? 'sparkle' : look.effect

  const skinMat = kit.toon(skin)
  const hairMat = kit.toon(hairC, { side: THREE.DoubleSide })
  const accentMat = kit.toon(accentC)
  const inkMat = kit.toon(INK)
  const whiteMat = kit.toon('#ffffff')
  const pantsMat = kit.toon(PANTS)
  const pattern = style === 'sequin' ? 'sequin' : look.pattern
  const cloth = pattern === 'plain' ? null : kit.tex(fabric(outfitC, accentC, pattern))
  if (cloth) cloth.repeat.set(4, 2)
  const outfitMat =
    style === 'sequin'
      ? new THREE.MeshStandardMaterial({ map: cloth, metalness: 0.55, roughness: 0.28, emissive: new THREE.Color(accentC), emissiveIntensity: 0.15 })
      : kit.toon(cloth ? '#ffffff' : outfitC, { map: cloth })
  const plainOutfit = kit.toon(outfitC)
  const gold = new THREE.MeshStandardMaterial({ color: 0xfec96b, metalness: 0.75, roughness: 0.25, emissive: 0x5a3a00, emissiveIntensity: 0.35 })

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
  joint('lHip', j.hips, 0.14, -0.02)
  joint('rHip', j.hips, -0.14, -0.02)
  joint('lKn', j.lHip, 0, -0.3)
  joint('rKn', j.rHip, 0, -0.3)
  joint('lSh', j.spine, 0.31, 0.5)
  joint('rSh', j.spine, -0.31, 0.5)
  joint('lEl', j.lSh, 0, -0.27)
  joint('rEl', j.rSh, 0, -0.27)
  joint('lHand', j.lEl, 0, -0.25)
  joint('rHand', j.rEl, 0, -0.25)
  const neck = new THREE.Group()
  neck.position.y = 0.6
  j.spine.add(neck)
  joint('head', neck, 0, 0.08)
  const skull = new THREE.Group() // the head's centre
  skull.position.y = 0.44
  j.head.add(skull)

  // ---------- legs ----------
  const legMat = style === 'dress' ? skinMat : pantsMat
  const shoeMat = style === 'tux' ? inkMat : whiteMat
  for (const side of ['l', 'r'] as const) {
    const hip = j[`${side}Hip`]
    const knee = j[`${side}Kn`]
    const thigh = part(kit, new THREE.CapsuleGeometry(0.105, 0.2, 6, 12), legMat)
    thigh.position.y = -0.15
    hip.add(thigh)
    const shin = part(kit, new THREE.CapsuleGeometry(0.095, 0.18, 6, 12), legMat)
    shin.position.y = -0.13
    knee.add(shin)
    const shoe = part(kit, new THREE.SphereGeometry(0.12, 16, 12), shoeMat)
    shoe.scale.set(1, 0.62, 1.45)
    shoe.position.set(0, -0.27, 0.05)
    knee.add(shoe)
    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.03, 16), accentMat)
    sole.scale.set(1, 1, 1.45)
    sole.position.set(0, -0.3, 0.05)
    knee.add(sole)
  }
  const pelvis = part(kit, new THREE.SphereGeometry(0.29, 20, 14), style === 'dress' ? outfitMat : pantsMat)
  pelvis.scale.set(1.05, 0.55, 0.85)
  pelvis.position.y = 0.03
  j.hips.add(pelvis)

  // ---------- body ----------
  const torsoGeo = new THREE.LatheGeometry(
    TORSO.map(([r, y]) => new THREE.Vector2(r, y)),
    28,
  )
  const torso = part(kit, torsoGeo, outfitMat)
  j.spine.add(torso)
  /** Puts a detail on the front of the chest at height y. */
  const onChest = (o: THREE.Object3D, y: number, x = 0, out = 0.012) => {
    const r = torsoRadius(y)
    const z = Math.sqrt(Math.max(0, r * r - x * x))
    o.position.set(x, y, z + out)
    o.rotation.y = Math.asin(Math.min(1, x / Math.max(r, 1e-3)))
    j.spine.add(o)
    return o
  }
  const flat = (shape: THREE.Shape, mat: THREE.Material, depth = 0.02) =>
    part(kit, new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), mat, false)
  const tri = (pts: [number, number][]) => {
    const s = new THREE.Shape()
    pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
    s.closePath()
    return s
  }

  let skirt: THREE.Object3D | null = null
  switch (style) {
    case 'tee': {
      onChest(flat(starShape(0.1, 0.045), accentMat), 0.36)
      break
    }
    case 'jacket': {
      onChest(flat(tri([[-0.1, 0.0], [0.1, 0.0], [0, -0.3]]), whiteMat, 0.01), 0.6, 0, 0)
      const lapel = tri([[0, 0], [0.09, -0.02], [0.02, -0.3]])
      onChest(flat(lapel, accentMat), 0.6, 0.04).rotation.z = 0.05
      onChest(flat(lapel, accentMat), 0.6, -0.04).scale.x = -1
      onChest(new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), inkMat), 0.18)
      break
    }
    case 'hoodie': {
      const hood = part(kit, new THREE.TorusGeometry(0.2, 0.08, 10, 20), plainOutfit)
      hood.position.set(0, 0.6, -0.14)
      hood.rotation.x = -0.9
      j.spine.add(hood)
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.04), accentMat)
      onChest(pocket, 0.14, 0, 0)
      for (const x of [-0.06, 0.06]) {
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 6), whiteMat)
        onChest(cord, 0.48, x, 0.01)
      }
      break
    }
    case 'dress': {
      const geo = new THREE.CylinderGeometry(0.31, 0.62, 0.46, 32, 1, true)
      skirt = part(kit, geo, kit.toon(cloth ? '#ffffff' : outfitC, { map: cloth, side: THREE.DoubleSide }))
      skirt.position.y = -0.1
      j.hips.add(skirt)
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 8, 40), accentMat)
      trim.rotation.x = Math.PI / 2
      trim.position.y = -0.23
      skirt.add(trim)
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.315, 0.035, 8, 32), accentMat)
      band.rotation.x = Math.PI / 2
      band.position.y = 0.05
      j.spine.add(band)
      break
    }
    case 'tux': {
      onChest(flat(tri([[-0.12, 0.0], [0.12, 0.0], [0, -0.42]]), whiteMat, 0.01), 0.62, 0, 0)
      const lapel = tri([[0, 0], [0.1, -0.03], [0.015, -0.4]])
      onChest(flat(lapel, inkMat), 0.62, 0.05)
      onChest(flat(lapel, inkMat), 0.62, -0.05).scale.x = -1
      const bow = new THREE.Group()
      for (const s of [1, -1]) {
        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 10), accentMat)
        wing.rotation.z = (s * Math.PI) / 2
        wing.position.x = s * 0.05
        bow.add(wing)
      }
      bow.add(new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), accentMat))
      onChest(bow, 0.58, 0, 0.03)
      for (const y of [0.4, 0.3]) onChest(new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), inkMat), y, 0, 0.012)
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
    const upper = part(kit, new THREE.CapsuleGeometry(0.078, 0.14, 6, 12), upperMat)
    upper.position.y = -0.12
    sh.add(upper)
    if (style === 'tee') {
      const sleeve = part(kit, new THREE.CylinderGeometry(0.1, 0.11, 0.16, 14), plainOutfit)
      sleeve.position.y = -0.06
      sh.add(sleeve)
    }
    if (style === 'dress') {
      const puff = part(kit, new THREE.SphereGeometry(0.11, 14, 10), accentMat)
      puff.position.y = -0.02
      sh.add(puff)
    }
    const lower = part(kit, new THREE.CapsuleGeometry(0.072, 0.13, 6, 12), lowerMat)
    lower.position.y = -0.12
    el.add(lower)
    if (longSleeves) {
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.022, 6, 16), style === 'tux' ? whiteMat : accentMat)
      cuff.rotation.x = Math.PI / 2
      cuff.position.y = -0.22
      el.add(cuff)
    }
    const hand = part(kit, new THREE.SphereGeometry(0.085, 14, 10), skinMat)
    j[`${side}Hand`].add(hand)
    const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), skinMat)
    thumb.position.set(side === 'l' ? -0.05 : 0.05, 0.02, 0.06)
    j[`${side}Hand`].add(thumb)
  }

  // ---------- head ----------
  const neckMesh = part(kit, new THREE.CylinderGeometry(0.085, 0.095, 0.16, 12), skinMat)
  neckMesh.position.y = 0.04
  neck.add(neckMesh)
  const headMesh = part(kit, new THREE.SphereGeometry(HEAD_R, 40, 28), skinMat)
  headMesh.scale.set(1.04, 0.96, 0.96)
  skull.add(headMesh)
  for (const s of [1, -1]) {
    const ear = part(kit, new THREE.SphereGeometry(0.09, 12, 10), skinMat)
    ear.scale.set(0.6, 1, 0.8)
    ear.position.set(s * 0.53, -0.04, 0)
    skull.add(ear)
  }

  const face = new THREE.Group()
  skull.add(face)
  const masked = look.accessory === 'mask'
  const eyeOut = masked ? 0.035 : 0.005
  const eyeR = 0.072 * eyeScale
  const eyeLat = -0.04
  const eyeLon = 0.31

  const roundEye = (sparkly: boolean) => {
    const g = new THREE.Group()
    const ball = new THREE.Mesh(new THREE.SphereGeometry(eyeR, 16, 12), inkMat)
    ball.scale.set(sparkly ? 1.1 : 0.95, 1.25, 0.45)
    g.add(ball)
    const shine = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.34, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }))
    shine.position.set(eyeR * 0.3, eyeR * 0.45, eyeR * 0.4)
    g.add(shine)
    if (sparkly) {
      const s2 = shine.clone()
      s2.scale.setScalar(0.55)
      s2.position.set(-eyeR * 0.35, -eyeR * 0.45, eyeR * 0.4)
      g.add(s2)
    }
    return g
  }
  const arcEye = () => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(eyeR * 0.8, eyeR * 0.22, 6, 16, Math.PI), inkMat)
    m.position.y = -eyeR * 0.3
    return m
  }
  const makeEye = (left: boolean) => {
    switch (look.eyes) {
      case 'sparkle':
        return roundEye(true)
      case 'happy':
        return arcEye()
      case 'starry': {
        const m = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape(eyeR * 1.25, eyeR * 0.55), { depth: 0.015, bevelEnabled: false }), gold)
        return m
      }
      case 'wink':
        return left ? arcEye() : roundEye(false)
      case 'sleepy': {
        const g = new THREE.Group()
        const lid = new THREE.Mesh(new THREE.SphereGeometry(eyeR, 16, 12), inkMat)
        lid.scale.set(1, 0.42, 0.4)
        g.add(lid)
        return g
      }
      default:
        return roundEye(false)
    }
  }
  const eyes: THREE.Object3D[] = []
  for (const s of [1, -1]) {
    const e = makeEye(s === 1)
    onFace(face, e, eyeLat, s * eyeLon, eyeOut)
    eyes.push(e)
    // Eyebrows.
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.07, 4, 8), kit.toon(hairC))
    brow.rotation.z = Math.PI / 2 + s * 0.12
    onFace(face, brow, 0.2 + eyeR * 0.6, s * eyeLon, 0.004)
    // Cheeks.
    if (blush > 0) {
      const cheek = new THREE.Mesh(
        new THREE.CircleGeometry(0.075, 20),
        new THREE.MeshBasicMaterial({ color: 0xff8fa3, transparent: true, opacity: 0.2 + blush * 0.6, depthWrite: false }),
      )
      onFace(face, cheek, -0.2, s * 0.53, 0.004)
    }
  }

  const lipMat = kit.toon('#7a2e3b')
  const mouth = new THREE.Group()
  switch (look.mouth) {
    case 'grin': {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20, Math.PI, Math.PI), kit.toon('#5c1f2a'))
      mouth.add(m)
      const teeth = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.03), whiteMat)
      teeth.position.set(0, -0.016, 0.002)
      mouth.add(teeth)
      const tongue = new THREE.Mesh(new THREE.CircleGeometry(0.05, 14, Math.PI, Math.PI), kit.toon('#ff7f95'))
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
      mouth.add(new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.016, 6, 16, Math.PI), lipMat).rotateZ(Math.PI))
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
      mouth.add(new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.017, 6, 16, Math.PI), lipMat).rotateZ(Math.PI))
  }
  onFace(face, mouth, -0.3, 0, 0.006)

  // ---------- hair ----------
  const cap = part(kit, new THREE.SphereGeometry(0.565, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat)
  cap.rotation.x = -0.42
  cap.position.y = 0.03
  cap.scale.set(1.03, 1, 1)
  skull.add(cap)
  const blob = (r: number, lat: number, lon: number, dist = 0.53, scale?: [number, number, number]) => {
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
    const g = new THREE.SphereGeometry(0.595, 32, 16, Math.PI / 2 + gap, Math.PI * 2 - gap * 2, 0.2, bottom)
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
        g.position.set(s * 0.5, 0.12, -0.12)
        g.rotation.z = s * 0.55
        const t = part(kit, new THREE.CapsuleGeometry(0.13, 0.32, 6, 12), hairMat)
        t.position.y = -0.24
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

  // ---------- accessories ----------
  let mic: THREE.Object3D | null = null
  // Hats sit on top of big hair.
  const hatLift = look.hairStyle === 'afro' ? 0.24 : look.hairStyle === 'curly' || look.hairStyle === 'spiky' ? 0.1 : 0
  switch (look.accessory) {
    case 'mic': {
      const g = new THREE.Group()
      const handle = part(kit, new THREE.CylinderGeometry(0.03, 0.025, 0.24, 10), inkMat)
      handle.position.y = 0.06
      g.add(handle)
      const grille = part(kit, new THREE.SphereGeometry(0.07, 14, 10), new THREE.MeshStandardMaterial({ color: 0xd9dde3, metalness: 0.8, roughness: 0.3 }))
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
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.305, 0.08, 24), accentMat).translateY(0.08))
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
      const dome = part(kit, new THREE.SphereGeometry(0.585, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.4), accentMat)
      dome.rotation.x = -0.25
      dome.position.y = 0.04
      skull.add(dome)
      const visor = part(kit, new THREE.CylinderGeometry(0.36, 0.36, 0.03, 24, 1, false, -Math.PI / 2, Math.PI), accentMat)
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
      const band = part(kit, new THREE.CylinderGeometry(0.548, 0.548, 0.2, 32, 1, true, -1.2, 2.4), kit.toon(accentC, { side: THREE.DoubleSide }))
      band.position.y = Math.sin(eyeLat) * HEAD_R
      skull.add(band)
      const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.552, 0.552, 0.05, 32, 1, true, 1.2, Math.PI * 2 - 2.4), kit.toon(accentC, { side: THREE.DoubleSide }))
      tie.position.y = band.position.y
      skull.add(tie)
      break
    }
  }

  // ---------- glow, backdrop and floating effects ----------
  const extras = new THREE.Group()
  root.add(extras)
  const backdrop = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: kit.tex(radial(bgTop, bgBottom)), transparent: true, opacity: 0.6, depthWrite: false }),
  )
  backdrop.scale.set(4.4, 4.4, 1)
  backdrop.position.set(0, 1.3, -1.6)
  backdrop.renderOrder = -2
  extras.add(backdrop)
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
  extras.add(aura)

  type Floater = { s: THREE.Sprite; a: number; r: number; y: number; speed: number; size: number }
  const floaters: Floater[] = []
  const beams: THREE.Mesh[] = []
  if (effect === 'lights') {
    for (const s of [1, -1]) {
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(0.9, 3.4, 24, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xfff3d6, transparent: true, opacity: 0.1 + glow * 0.08, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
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
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }))
      const size = effect === 'confetti' ? 0.18 : 0.22 + (i % 3) * 0.06
      s.scale.set(size, size, 1)
      extras.add(s)
      floaters.push({ s, a: (i / count) * Math.PI * 2, r: 0.95 + (i % 3) * 0.18, y: 0.4 + ((i * 0.37) % 1.6), speed: 0.25 + (i % 4) * 0.08, size })
    }
  }

  // A heart that pops out for the finger-heart move.
  const heart = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.tex(glyph('hearts', '#ff5d8f')), transparent: true, depthWrite: false }))
  heart.visible = false
  root.add(heart)

  return {
    root,
    joints: j,
    look,
    /** Things that move on their own. */
    parts: { eyes, skirt, tail, sways, mic, floaters, beams, aura, heart, outfitMat, glow, sequin: style === 'sequin' },
    hasMic: look.accessory === 'mic',
    dispose() {
      root.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        const mat = m.material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
        else if (mat && mat !== kit.outline) mat.dispose()
      })
      kit.outline.dispose()
      kit.textures.forEach((t) => t.dispose())
    },
  }
}
