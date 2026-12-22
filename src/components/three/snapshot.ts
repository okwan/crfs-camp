import * as THREE from 'three'

import { buildCharacter, JOINTS, type Character, type Look } from './character'
import { MIC_ARM, REST } from './dances'
import { loadKidAssets, wearKid } from './kidBody'
import { keep, remember, saved, shotKey, shotLook, type ShotCrop } from '@/star/shotCache'

let renderer: THREE.WebGLRenderer | null = null
let scene: THREE.Scene | null = null
let camera: THREE.PerspectiveCamera | null = null
let failed = false
let previous: { dispose(): void } | null = null
const waiting = new Map<string, Promise<string | null>>()
const wanted = new Map<string, Set<AbortSignal | undefined>>()
let queue: Promise<unknown> = Promise.resolve()

function setup() {
  if (renderer || failed) return renderer
  try {
    const canvas = document.createElement('canvas')
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
    })
  } catch {
    failed = true
    return null
  }
  renderer.setPixelRatio(1)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== 'production'
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1.05
  scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9aa2, 2.3))
  const key = new THREE.DirectionalLight(0xfff3d6, 2.2)
  key.position.set(1.5, 3, 4)
  scene.add(key)
  const rim = new THREE.DirectionalLight(0x9fe8ff, 1.2)
  rim.position.set(-3, 2, -2)
  scene.add(rim)
  camera = new THREE.PerspectiveCamera(22, 1, 0.1, 50)
  return renderer
}

/** The part of the standing star (as fractions of its height, from the feet) each crop frames. */
const FRAMES: Record<ShotCrop, { lo: number; hi: number; aspect: number }> = {
  full: { lo: -0.03, hi: 1.03, aspect: 200 / 240 },
  head: { lo: 0.44, hi: 1.02, aspect: 1 },
  face: { lo: 0.5, hi: 0.88, aspect: 88 / 72 },
  body: { lo: 0, hi: 0.5, aspect: 160 / 100 },
  // The head and shoulders; frameExtra moves and widens this to fit the item.
  extra: { lo: 0.44, hi: 1.02, aspect: 1 },
}

/**
 * Where the floating effects go in a still picture, as fractions of the star's height from its
 * feet (x from its middle). Kept clear of the face and inside the frame, so each one reads.
 */
const SLOTS: [number, number][] = [
  [-0.34, 0.8],
  [0.35, 0.68],
  [-0.33, 0.3],
  [0.34, 0.2],
  [-0.37, 0.55],
  [0.36, 0.44],
  [-0.24, 0.07],
  [0.25, 0.94],
]

/**
 * A square around the star's head that also takes in all of the extra it is wearing, so a tall
 * hat, a crown, wide headphones or a held microphone are never cut off.
 */
function frameExtra(c: Character, box: THREE.Box3) {
  const h = box.max.y - box.min.y
  const f = FRAMES.extra
  const item = new THREE.Box3()
  for (const o of c.parts.extra) item.expandByObject(o, true)
  const x = (box.min.x + box.max.x) / 2
  const half = (h * (f.hi - f.lo)) / 2
  const y = box.min.y + (h * (f.lo + f.hi)) / 2
  const area = new THREE.Box2(new THREE.Vector2(x - half, y - half), new THREE.Vector2(x + half, y + half))
  if (!item.isEmpty()) {
    const air = h * 0.03
    area.expandByPoint(new THREE.Vector2(item.min.x - air, item.min.y - air))
    area.expandByPoint(new THREE.Vector2(item.max.x + air, item.max.y + air))
  }
  const mid = area.getCenter(new THREE.Vector2())
  const size = area.getSize(new THREE.Vector2())
  return { x: mid.x, y: mid.y, span: Math.max(size.x, size.y) }
}

/** Close-ups leave the effects out; whole-star pictures show them big and in front. */
function placeEffects(c: Character, crop: ShotCrop, box: THREE.Box3) {
  const { floaters } = c.parts
  const h = box.max.y - box.min.y
  const x0 = (box.min.x + box.max.x) / 2
  const z = box.max.z + 0.05
  floaters.forEach((fl, i) => {
    const slot = SLOTS[i]
    fl.s.visible = crop === 'full' && !!slot
    if (!slot) return
    // The star turns a little to its left, which carries the left side further out.
    fl.s.position.set(x0 + slot[0] * h * (slot[0] < 0 ? 0.8 : 1), box.min.y + slot[1] * h, z)
    // Confetti pieces are smaller by design; everything else is drawn big enough for a tile.
    fl.s.scale.setScalar(h * (fl.size < 0.14 ? 0.24 : 0.21 + (i % 3) * 0.03))
  })
}

async function render(look: Look, crop: ShotCrop, px: number): Promise<Blob | null> {
  const assets = await loadKidAssets(look)
  const r = setup()
  if (!r || !scene || !camera) return null
  const base = buildCharacter(look, { bodyless: true })
  const c = wearKid(base, base.look, assets)
  for (const name of JOINTS) {
    const v = REST[name]
    c.joints[name].rotation.set(v[0], v[1], v[2])
  }
  // Held at the side the microphone is hard to see, so pictures show it held up to sing, as on stage.
  if ((crop === 'extra' || crop === 'full') && c.hasMic) {
    for (const name of JOINTS) {
      const v = MIC_ARM[name]
      if (v) c.joints[name].rotation.set(v[0], v[1], v[2])
    }
  }
  c.joints.center.position.y = c.centerY
  const { aura, heart } = c.parts
  aura.visible = false
  heart.visible = false
  c.root.updateMatrixWorld(true)
  c.sync?.()
  c.root.updateMatrixWorld(true)

  // Frame from the worn model itself.
  const box = new THREE.Box3()
  c.root.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) box.expandByObject(o, true)
  })
  if (box.isEmpty()) box.setFromObject(c.root)
  const h = box.max.y - box.min.y
  placeEffects(c, crop, box)
  const f = FRAMES[crop]
  const lo = box.min.y + h * f.lo
  let hi = box.min.y + h * f.hi
  if (crop === 'full' && c.parts.extra.length > 0) {
    // Step back for a tall hat rather than cutting its top off.
    const item = new THREE.Box3()
    for (const o of c.parts.extra) item.expandByObject(o, true)
    hi = Math.max(hi, item.max.y + h * 0.04)
  }
  r.setSize(px, Math.round(px / f.aspect), false)
  camera.aspect = f.aspect
  camera.updateProjectionMatrix()
  let span = hi - lo
  let mid = (lo + hi) / 2
  let x = 0
  // A slight turn reads as 3D.
  c.root.rotation.y = crop === 'face' ? 0 : -0.32
  if (crop === 'extra') {
    c.root.updateMatrixWorld(true)
    ;({ x, y: mid, span } = frameExtra(c, box))
  }
  const dist = span / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) + box.max.z
  camera.position.set(x, mid + span * 0.04, dist)
  camera.lookAt(x, mid, 0)

  scene.add(c.root)
  r.render(scene, camera)
  scene.remove(c.root)
  // Free the previous star only now, after this one has used the same shader programs.
  previous?.dispose()
  previous = c
  // Encoding happens off the main thread with toBlob (toDataURL blocked taps for ~0.3 s).
  return new Promise<Blob | null>((done) => r.domElement.toBlob(done, 'image/webp', 0.9))
}

/**
 * A small picture of the 3D star wearing this look, as an object URL. Pictures are made one at
 * a time on one shared offscreen renderer in quiet moments, and kept (in memory and in the
 * browser's cache storage), so a grid of tiles stays light. Resolves to null without WebGL.
 */
export function snapshot(
  look: Look,
  crop: ShotCrop,
  px = 200,
  signal?: AbortSignal,
): Promise<string | null> {
  const key = shotKey(look, crop, px)
  // A picture is skipped only if everyone who asked for it has stopped wanting it.
  const askers = wanted.get(key) ?? new Set<AbortSignal | undefined>()
  askers.add(signal)
  wanted.set(key, askers)
  const pending = waiting.get(key)
  if (pending) return pending
  const job = saved(key).then((hit) => {
    if (hit) return hit
    const made = queue
      .then(idle)
      .then(() => {
        const still = [...(wanted.get(key) ?? [])].some((a) => !a?.aborted)
        return still ? render(shotLook(look, crop), crop, px) : null
      })
      .then((blob) => {
        if (!blob) return null
        const url = URL.createObjectURL(blob)
        remember(key, url)
        keep(key, blob)
        return url
      })
    queue = made.catch(() => null)
    return made
  })
  const tracked = job
    .catch(() => null)
    .finally(() => {
      waiting.delete(key)
      wanted.delete(key)
    })
  waiting.set(key, tracked)
  return tracked
}

/** Waits for a quiet moment, so pictures are made between taps, not during them. */
function idle() {
  return new Promise<void>((r) => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => r(), { timeout: 60 })
    else setTimeout(r, 16)
  })
}
