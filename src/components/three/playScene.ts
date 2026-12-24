import * as THREE from 'three'

import { allFound, jump, nearest, newWorld, nextRound, onStage, speedOf, STAGE, step, type Steer } from '@/star/play/world'
import type { Look } from './character'
import { loadIdol } from './idolBody'
import { createStandee } from './standee'
import { studioLight } from './studioLight'

/** The K-pop light colours used for the crowd's lightsticks and the rim of the stage. */
const LIGHTS = [0xff9fce, 0x9fd8ff, 0xffe08a, 0xc9a6ff, 0xa6f0d2]
const FLOOR_R = 1.16 // the floor reaches a little past where the star can walk

type Options = {
  look: Look
  /** Shown in lights on the big screen at the back. */
  name: string
  /** The star's signature move, danced when every floating star is collected. */
  move: string
  /** Beats of music so far, or null when it's quiet. */
  beat: () => number | null
  onReady: () => void
  onCount: (got: number, round: number) => void
  onDance: (move: string | null) => void
}

function starShape() {
  const s = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.46 : 1
    const a = (i * Math.PI) / 5 + Math.PI / 2
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r)
  }
  s.closePath()
  return s
}

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Pale boards with a big star in the middle. */
const floorTexture = () =>
  canvas(512, 512, (g) => {
    const wash = g.createRadialGradient(256, 256, 20, 256, 256, 256)
    wash.addColorStop(0, '#fff6fd')
    wash.addColorStop(0.6, '#e9dcfb')
    wash.addColorStop(1, '#bfaaf0')
    g.fillStyle = wash
    g.fillRect(0, 0, 512, 512)
    g.strokeStyle = 'rgba(122,95,168,0.12)'
    g.lineWidth = 2
    for (let x = 0; x <= 512; x += 32) {
      g.beginPath()
      g.moveTo(x, 0)
      g.lineTo(x, 512)
      g.stroke()
    }
    g.translate(256, 256)
    g.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2
      const r = i % 2 ? 52 : 112
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    g.closePath()
    g.fillStyle = 'rgba(255,255,255,0.75)'
    g.fill()
  })

/** The child's star's name in lights. */
const screenTexture = (name: string, font: string) =>
  canvas(1024, 384, (g) => {
    const wash = g.createLinearGradient(0, 0, 1024, 384)
    wash.addColorStop(0, '#ff9fce')
    wash.addColorStop(0.5, '#b79bff')
    wash.addColorStop(1, '#7fc4ff')
    g.fillStyle = wash
    g.fillRect(0, 0, 1024, 384)
    g.fillStyle = 'rgba(255,255,255,0.16)'
    for (let x = -384; x < 1024; x += 96) {
      g.beginPath()
      g.moveTo(x, 384)
      g.lineTo(x + 384, 0)
      g.lineTo(x + 420, 0)
      g.lineTo(x + 36, 384)
      g.fill()
    }
    let size = 190
    do g.font = `800 ${(size -= 8)}px ${font}`
    while (g.measureText(name).width > 900 && size > 40)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.shadowColor = 'rgba(70,30,120,0.55)'
    g.shadowBlur = 24
    g.fillStyle = '#ffffff'
    g.fillText(name, 512, 200)
  })

/**
 * The stage a child walks their star around on. Draws into `host` until `dispose`; throws where
 * WebGL isn't available.
 */
export function createPlayScene(host: HTMLElement, opts: Options) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== 'production'
  host.appendChild(renderer.domElement)
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80)
  const reflections = studioLight(renderer, scene)
  const textures: THREE.Texture[] = [reflections]

  // ---------- the stage ----------
  const floorTex = floorTexture()
  textures.push(floorTex)
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(FLOOR_R, 72),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.45 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.scale.set(STAGE.x, STAGE.z, 1)
  scene.add(floor)
  const side = new THREE.Mesh(
    new THREE.CylinderGeometry(FLOOR_R, FLOOR_R, 0.5, 72, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x4b3a7a, roughness: 0.6 }),
  )
  side.position.y = -0.26
  side.scale.set(STAGE.x, 1, STAGE.z)
  scene.add(side)

  const dummy = new THREE.Object3D()
  const colour = new THREE.Color()
  // Bulbs around the rim.
  const BULBS = 48
  const bulbs = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.075, 10, 8),
    new THREE.MeshBasicMaterial({ toneMapped: false }),
    BULBS,
  )
  for (let i = 0; i < BULBS; i++) {
    const a = (i / BULBS) * Math.PI * 2
    dummy.position.set(Math.sin(a) * STAGE.x * FLOOR_R, -0.04, Math.cos(a) * STAGE.z * FLOOR_R)
    dummy.updateMatrix()
    bulbs.setMatrixAt(i, dummy.matrix)
    bulbs.setColorAt(i, colour.setHex(LIGHTS[i % LIGHTS.length]))
  }
  scene.add(bulbs)

  // The big screen at the back.
  const font = getComputedStyle(host).getPropertyValue('--font-display') || 'sans-serif'
  const screenTex = screenTexture(opts.name, font)
  textures.push(screenTex)
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 2.1),
    new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }),
  )
  screen.position.set(0, 2.75, -STAGE.z * FLOOR_R - 0.7)
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(5.9, 2.4, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x3a2d63, roughness: 0.5 }),
  )
  frame.position.copy(screen.position).z -= 0.12
  const legs = [-2.2, 2.2].map((x) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.4, 0.16), frame.material)
    leg.position.set(x, 0, frame.position.z)
    return leg
  })
  scene.add(screen, frame, ...legs)

  // The crowd's lightsticks, behind and beside the stage.
  const CROWD = 90
  const sticks = new THREE.InstancedMesh(
    new THREE.CapsuleGeometry(0.07, 0.42, 3, 8),
    new THREE.MeshBasicMaterial({ toneMapped: false }),
    CROWD,
  )
  const seats = Array.from({ length: CROWD }, (_, i) => {
    // Three rows, from the front left round the back to the front right.
    const row = i % 3
    const a = Math.PI + (i / (CROWD - 1) - 0.5) * Math.PI * 1.45
    const far = FLOOR_R + 0.3 + row * 0.2
    return { x: Math.sin(a) * STAGE.x * far, z: Math.cos(a) * STAGE.z * far, y: -0.25 + row * 0.16, wave: i * 1.7 }
  })
  seats.forEach((_, i) => sticks.setColorAt(i, colour.setHex(LIGHTS[(i * 7) % LIGHTS.length])))
  scene.add(sticks)
  let cheer = 0 // 0..1: how hard the crowd waves
  let wave = 0
  const waveSticks = (dt: number, beats: number | null = null) => {
    if (beats == null) wave += dt * (1.6 + cheer * 5)
    else wave = beats * Math.PI // one side to the other every beat
    seats.forEach((s, i) => {
      const w = Math.sin(wave + s.wave * 0.25)
      dummy.position.set(s.x, s.y + Math.abs(w) * 0.16 * cheer, s.z)
      dummy.rotation.set(0, 0, w * (0.18 + cheer * 0.35))
      dummy.updateMatrix()
      sticks.setMatrixAt(i, dummy.matrix)
    })
    sticks.instanceMatrix.needsUpdate = true
  }
  dummy.rotation.set(0, 0, 0)
  waveSticks(0)

  // ---------- things on the stage ----------
  const world = newWorld()
  const goldGeo = new THREE.ExtrudeGeometry(starShape(), { depth: 0.3, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.12, bevelSegments: 3 })
  goldGeo.center()
  goldGeo.scale(0.24, 0.24, 0.24)
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc53d, emissive: 0xffa400, emissiveIntensity: 0.35, metalness: 0.25, roughness: 0.3 })
  const spotGeo = new THREE.CircleGeometry(0.24, 24)
  const spotMat = new THREE.MeshBasicMaterial({ color: 0xf0a500, transparent: true, opacity: 0.38, depthWrite: false })
  const prizes = world.prizes.map(() => {
    const star = new THREE.Mesh(goldGeo, gold)
    // A spot on the floor shows where a floating star is.
    const spot = new THREE.Mesh(spotGeo, spotMat)
    spot.rotation.x = -Math.PI / 2
    scene.add(star, spot)
    return { star, spot, gone: 0 }
  })
  const setPrizes = () =>
    world.prizes.forEach((p, i) => {
      const o = prizes[i]
      o.gone = 0
      o.star.visible = o.spot.visible = true
      o.star.scale.setScalar(1)
      o.star.position.set(p.x, p.y, p.z)
      o.spot.position.set(p.x, 0.012, p.z)
    })
  setPrizes()

  // An arrow at the star's feet points to the nearest one.
  const arrowShape = new THREE.Shape()
  arrowShape.moveTo(0, -0.2)
  arrowShape.lineTo(0.17, 0.1)
  arrowShape.lineTo(0, 0.02)
  arrowShape.lineTo(-0.17, 0.1)
  const arrow = new THREE.Mesh(
    new THREE.ShapeGeometry(arrowShape),
    new THREE.MeshBasicMaterial({ color: 0xe0559b, transparent: true, depthWrite: false }),
  )
  arrow.rotation.x = -Math.PI / 2
  const arrowTurn = new THREE.Group()
  arrow.position.set(0, 0.02, 0.85)
  arrow.scale.setScalar(1.2)
  arrowTurn.add(arrow)
  scene.add(arrowTurn)

  // A ring where a tap sends the star.
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.2, 0.28, 32),
    new THREE.MeshBasicMaterial({ color: 0xe0559b, transparent: true, opacity: 0.8, depthWrite: false }),
  )
  ring.rotation.x = -Math.PI / 2
  ring.visible = false
  scene.add(ring)

  // Confetti for a full set.
  const BITS = 120
  const confetti = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.09, 0.15),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }),
    BITS,
  )
  confetti.frustumCulled = false
  confetti.visible = false
  const bits = Array.from({ length: BITS }, (_, i) => {
    confetti.setColorAt(i, colour.setHex(LIGHTS[i % LIGHTS.length]))
    return { p: new THREE.Vector3(), v: new THREE.Vector3(), spin: 2 + Math.random() * 6 }
  })
  scene.add(confetti)
  let party = 0 // seconds of confetti left
  const throwConfetti = () => {
    party = 3.5
    if (calm) return
    confetti.visible = true
    for (const b of bits) {
      const a = Math.random() * Math.PI * 2
      b.p.set(world.x, 1.2, world.z)
      b.v.set(Math.cos(a) * (1 + Math.random() * 2), 4 + Math.random() * 3.5, Math.sin(a) * (1 + Math.random() * 2))
    }
  }

  // ---------- the star ----------
  const standee = createStandee()
  scene.add(standee.root)
  let disposed = false
  const begin = () => {
    if (disposed) return
    standee.setLook(opts.look)
    opts.onReady()
  }
  // If the models can't load, the standee shows the plain star instead.
  loadIdol(opts.look).then(begin, begin)

  let dancing: string | null = null
  const setDance = (move: string | null) => {
    if (move === dancing) return
    dancing = move
    if (move) {
      world.goal = null
      world.face = 0 // dance to the audience
      standee.dance(move, true)
    } else standee.stopDance()
    opts.onDance(move)
  }

  // ---------- camera ----------
  const look = new THREE.Vector3()
  const eye = new THREE.Vector3()
  let back = 9
  const resize = () => {
    const w = host.clientWidth || 1
    const h = host.clientHeight || 1
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    // Tall phone screens show less of the stage's width, so stand further back.
    back = THREE.MathUtils.clamp(7.6 / Math.sqrt(camera.aspect), 8, 9.8)
    follow(1)
  }
  function follow(k: number) {
    // Follow the star, but keep some of the stage and the name on the screen in view.
    look.lerp(new THREE.Vector3(world.x * 0.8, 1.05, world.z * 0.7), k)
    eye.set(look.x * 0.9, 3.5, look.z + back)
    camera.position.copy(eye)
    camera.lookAt(look)
  }
  const ro = new ResizeObserver(resize)
  ro.observe(host)
  resize()

  // ---------- each frame ----------
  const steer: Steer = { x: 0, z: 0 }
  const timer = new THREE.Timer()
  let raf = 0
  let last = 0
  let slow = 0
  let minGap = 0
  const frameOnce = (now: number) => {
    raf = requestAnimationFrame(frameOnce)
    if (now - last < minGap - 2) return
    // Phones that can't keep up get a softer picture, then a steady 30 a second.
    const gap = now - last
    if (last && gap < 1000) slow = gap > 45 ? slow + 1 : Math.max(0, slow - 1)
    last = now
    if (slow > 12) {
      slow = 0
      if (renderer.getPixelRatio() > 1) {
        renderer.setPixelRatio(renderer.getPixelRatio() > 1.5 ? 1.25 : 1)
        resize()
      } else minGap = 1000 / 30
    }
    timer.update(now)
    const dt = Math.min(timer.getDelta(), 0.25)
    const t = timer.getElapsed()

    // Small steps, so a slow phone doesn't jump past anything.
    let count = false
    for (let left = dt; left > 0; left -= 1 / 60) {
      for (const p of step(world, steer, Math.min(left, 1 / 60))) {
        prizes[world.prizes.indexOf(p)].gone = 0.001
        cheer = 1
        count = true
      }
    }
    const speed = speedOf(world)
    if (dancing && (speed > 0.12 || world.y > 0)) setDance(null)
    if (count) opts.onCount(world.prizes.filter((p) => p.got).length, world.round)
    if (allFound(world) && party <= 0 && !prizes.some((o) => o.star.visible)) {
      if (world.y === 0) {
        throwConfetti()
        world.vx = world.vz = 0
        setDance(opts.move)
      }
    }
    if (party > 0) {
      party -= dt
      cheer = 1
      if (party <= 0) {
        confetti.visible = false
        nextRound(world)
        setPrizes()
        opts.onCount(0, world.round)
      }
    }

    standee.root.position.set(world.x, 0.012, world.z) // its shadow lies just above the floor
    const beats = opts.beat()
    standee.keepTime(beats)
    standee.lead(world.face, speed, world.y)
    standee.update(Math.min(dt, 0.05), t, false)

    world.prizes.forEach((p, i) => {
      const { star, spot, gone } = prizes[i]
      if (!star.visible) return
      star.rotation.y = calm ? 0 : t * 1.8 + i
      star.position.y = p.y + (calm ? 0 : Math.sin(t * 2.2 + i) * 0.07)
      if (gone) {
        prizes[i].gone += dt
        const k = Math.min(1, prizes[i].gone / 0.3)
        star.position.y += k * 0.7
        star.scale.setScalar((1 + k * 0.6) * (1 - k * k))
        star.visible = k < 1
        spot.visible = false
      }
    })
    const next = nearest(world)
    arrowTurn.visible = !!next && !dancing && world.y === 0
    if (next) {
      arrowTurn.position.set(world.x, 0, world.z)
      arrowTurn.rotation.y = Math.atan2(next.x - world.x, next.z - world.z)
    }
    ring.visible = !!world.goal
    if (world.goal) ring.position.set(world.goal.x, 0.015, world.goal.z)

    cheer = Math.max(dancing ? 0.7 : 0, cheer - dt * 0.6)
    if (!calm) waveSticks(dt, beats)
    if (confetti.visible) {
      bits.forEach((b, i) => {
        b.v.y -= 7 * dt
        b.v.multiplyScalar(1 - dt)
        b.p.addScaledVector(b.v, dt)
        dummy.position.copy(b.p)
        dummy.rotation.set(t * b.spin, t * b.spin * 0.7, i)
        dummy.updateMatrix()
        confetti.setMatrixAt(i, dummy.matrix)
      })
      confetti.instanceMatrix.needsUpdate = true
    }

    follow(1 - Math.exp(-dt * 5))
    renderer.render(scene, camera)
  }
  raf = requestAnimationFrame(frameOnce)

  const ray = new THREE.Raycaster()
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const hit = new THREE.Vector3()
  return {
    /** Steers with the stick or the keys: -1 to 1 each way, z towards the audience. */
    steer(x: number, z: number) {
      steer.x = x
      steer.z = z
    },
    jump() {
      if (jump(world)) setDance(null)
    },
    dance: setDance,
    /** Walks to the spot on the stage under this point of the screen. */
    walkTo(clientX: number, clientY: number) {
      const r = renderer.domElement.getBoundingClientRect()
      const at = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, 1 - ((clientY - r.top) / r.height) * 2)
      ray.setFromCamera(at, camera)
      if (!ray.ray.intersectPlane(ground, hit)) return
      setDance(null)
      world.goal = onStage(hit.x, hit.z)
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      ro.disconnect()
      standee.dispose()
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        for (const mat of m.material ? [m.material].flat() : []) mat.dispose()
        if (o instanceof THREE.InstancedMesh) o.dispose()
      })
      textures.forEach((x) => x.dispose())
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}

export type PlayScene = ReturnType<typeof createPlayScene>
