import * as THREE from 'three'

import { buildCharacter, JOINTS, type Look } from './character'
import { REST } from './dances'
import { loadKidAssets, wearKid } from './kidBody'

/** Which part of the star a picture shows. Matches the option tiles' crops. */
export type ShotCrop = 'full' | 'head' | 'face' | 'body'

let renderer: THREE.WebGLRenderer | null = null
let scene: THREE.Scene | null = null
let camera: THREE.PerspectiveCamera | null = null
let failed = false
const cache = new Map<string, string>()
const waiting = new Map<string, Promise<string | null>>()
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
}

async function render(look: Look, crop: ShotCrop, px: number): Promise<string | null> {
  const assets = await loadKidAssets()
  const r = setup()
  if (!r || !scene || !camera) return null
  const base = buildCharacter(look, { bodyless: true })
  const c = wearKid(base, base.look, assets)
  for (const name of JOINTS) {
    const v = REST[name]
    c.joints[name].rotation.set(v[0], v[1], v[2])
  }
  c.joints.center.position.y = c.centerY
  const { floaters, beams, aura, heart } = c.parts
  aura.visible = false
  heart.visible = false
  // Close-ups leave out the floating effects; whole-star pictures keep them, spread round the star.
  for (const fl of floaters) {
    // Spread to the sides only, so nothing floats across the face.
    const side = Math.cos(fl.a) >= 0 ? 1 : -1
    fl.s.visible = crop === 'full' && Math.abs(Math.cos(fl.a)) > 0.35
    fl.s.position.set(side * (0.75 + Math.abs(Math.cos(fl.a)) * 0.35), fl.y, -0.2)
  }
  for (const m of beams) m.visible = crop === 'full'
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
  const f = FRAMES[crop]
  const lo = box.min.y + h * f.lo
  const hi = box.min.y + h * f.hi
  r.setSize(px, Math.round(px / f.aspect), false)
  camera.aspect = f.aspect
  camera.updateProjectionMatrix()
  const span = hi - lo
  const mid = (lo + hi) / 2
  const dist = span / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) + box.max.z
  camera.position.set(0, mid + span * 0.04, dist)
  camera.lookAt(0, mid, 0)

  // A slight turn reads as 3D.
  c.root.rotation.y = crop === 'face' ? 0 : -0.32
  scene.add(c.root)
  r.render(scene, camera)
  const url = r.domElement.toDataURL('image/png')
  scene.remove(c.root)
  c.dispose()
  return url
}

/**
 * A small picture of the 3D star wearing this look, as a data URL. Pictures are made one at a
 * time on one shared offscreen renderer and remembered, so a grid of tiles stays light.
 * Resolves to null where WebGL isn't available.
 */
export function snapshot(
  look: Look,
  crop: ShotCrop,
  px = 200,
  signal?: AbortSignal,
): Promise<string | null> {
  const key = crop + px + JSON.stringify(look)
  const hit = cache.get(key)
  if (hit) return Promise.resolve(hit)
  const pending = waiting.get(key)
  if (pending) return pending
  const job = queue
    .then(idle)
    .then(() => (signal?.aborted ? null : render(look, crop, px)))
    .then((url) => {
      if (url) {
        cache.set(key, url)
        if (cache.size > 400) cache.delete(cache.keys().next().value!)
      }
      waiting.delete(key)
      return url
    })
    .catch(() => {
      waiting.delete(key)
      return null
    })
  queue = job
  waiting.set(key, job)
  return job
}

/** Waits for a quiet moment, so pictures are made between taps, not during them. */
function idle() {
  return new Promise<void>((r) => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => r(), { timeout: 500 })
    else setTimeout(r, 16)
  })
}
