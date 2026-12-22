'use client'

import React, { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

import type { Look } from './character'
import { createStandee, STAR_H, type Standee } from './standee'

export type StageVariant = 'hero' | 'studio'

const BRAND = { sun: 0xfec96b, teal: 0x3fa9cc, rose: 0xcc969f, leaf: 0x65bc7b, white: 0xffffff }
const CONFETTI = [BRAND.sun, BRAND.teal, BRAND.rose, BRAND.leaf, BRAND.white, 0xef7fb0]

function starShape(outer: number, inner: number) {
  const s = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = (Math.PI / 5) * i + Math.PI / 2
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) s.moveTo(x, y)
    else s.lineTo(x, y)
  }
  s.closePath()
  return s
}

/** A soft round dot, drawn once, for the sparkles. */
function dotTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.35, 'rgba(255,240,200,0.8)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** A light beam: a cone that fades out towards the floor. */
function beam(color: number, height: number, radius: number) {
  const geo = new THREE.ConeGeometry(radius, height, 48, 1, true)
  geo.translate(0, -height / 2, 0)
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uHeight: { value: height }, uStrength: { value: 0.22 } },
    vertexShader: `
      varying float vFade;
      varying vec3 vNormal;
      varying vec3 vView;
      uniform float uHeight;
      void main() {
        vFade = 1.0 - clamp(-position.y / uHeight, 0.0, 1.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float vFade;
      varying vec3 vNormal;
      varying vec3 vView;
      uniform vec3 uColor;
      uniform float uStrength;
      void main() {
        float rim = pow(abs(dot(vNormal, vView)), 1.6);
        gl_FragColor = vec4(uColor, vFade * vFade * rim * uStrength);
      }`,
  })
  return new THREE.Mesh(geo, mat)
}

/**
 * The 3D layer of the home hero (sweeping spotlights, floating stars and sparkles that lean
 * towards the pointer) and of the Build-A-Star studio (the star on its photocard, and
 * confetti on cue).
 * Draws one still frame for people who prefer less motion, pauses off screen, and
 * quietly does nothing where WebGL isn't available (the CSS backdrop stays).
 */
export type Figure = { look: Look }

export default function StageScene({
  variant,
  burst = 0,
  hop = 0,
  dance,
  figure,
  anchor,
  onReady,
}: {
  variant: StageVariant
  burst?: number
  /** Bump to make the figure hop (something changed). */
  hop?: number
  /** Bump n to play a move (by its id). */
  dance?: { move: string; n: number }
  /** The child's star, shown as a 3D character in the studio. */
  figure?: Figure
  /** The element the figure should sit over (and that takes the drag to spin). */
  anchor?: React.RefObject<HTMLElement | null>
  onReady?: (ready: boolean) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const burstRef = useRef<(() => void) | null>(null)
  const lastBurst = useRef(burst)
  const lastHop = useRef(hop)
  const lastDance = useRef(dance?.n ?? 0)
  const standeeRef = useRef<Standee | null>(null)
  const figureRef = useRef(figure)
  const onReadyRef = useRef(onReady)
  useEffect(() => {
    onReadyRef.current = onReady
  })

  useEffect(() => {
    const el = host.current
    if (!el) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: variant === 'studio' || window.devicePixelRatio < 2, powerPreference: 'low-power' })
    } catch {
      return // no WebGL: the CSS stage stays as it is
    }
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const small = window.innerWidth < 700
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, variant === 'studio' ? 2 : small ? 1.5 : 1.75))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    // Checking shader logs makes the browser wait for each new shader; only worth it while developing.
    renderer.debug.checkShaderErrors = process.env.NODE_ENV !== 'production'
    renderer.domElement.setAttribute('aria-hidden', 'true')
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100)
    camera.position.set(0, 0, 14)

    const studio = variant === 'studio'
    scene.add(
      studio
        ? new THREE.HemisphereLight(0xffffff, 0xd9c8f0, 1.3)
        : new THREE.AmbientLight(0xffffff, 0.55),
    )
    const key = new THREE.DirectionalLight(studio ? 0xfff3e0 : 0xfff3d6, studio ? 2 : 1.6)
    key.position.set(3, 6, 8)
    scene.add(key)
    let envTex: THREE.Texture | null = null
    if (studio) {
      // Soft studio reflections and film-style tone mapping, for the star.
      renderer.toneMapping = THREE.NeutralToneMapping
      renderer.toneMappingExposure = 1.02
      const pmrem = new THREE.PMREMGenerator(renderer)
      const room = new RoomEnvironment()
      envTex = pmrem.fromScene(room, 0.04).texture
      scene.environment = envTex
      scene.environmentIntensity = 0.55
      room.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        ;(m.material as THREE.Material | undefined)?.dispose()
      })
      pmrem.dispose()
      // Cool and pink rim lights from behind, so the star stands out from its card.
      const rimA = new THREE.DirectionalLight(0xa9dcff, 1.6)
      rimA.position.set(-5, 4, -6)
      scene.add(rimA)
      const rimB = new THREE.DirectionalLight(0xffb8dc, 1.6)
      rimB.position.set(5, 3, -5)
      scene.add(rimB)
    }
    const glow = new THREE.PointLight(BRAND.sun, 30, 30, 1.6)
    glow.position.set(0, 2, 6)
    if (!studio) scene.add(glow)

    // Spotlights from above.
    const beams = new THREE.Group()
    const beamDefs: [number, number, number][] =
      variant === 'hero'
        ? [
            [BRAND.sun, 4.5, 0.25],
            [BRAND.teal, -5.5, -0.2],
            [BRAND.rose, -0.5, 0.05],
          ]
        : [
            [BRAND.sun, 0, 0],
            [BRAND.teal, -4, -0.25],
            [BRAND.rose, 4, 0.25],
          ]
    for (const [color, x, tilt] of beamDefs) {
      const b = beam(color, 22, variant === 'hero' ? 4.2 : 3.4)
      b.position.set(x, 9.5, -4)
      b.rotation.z = tilt
      b.userData.baseTilt = tilt
      beams.add(b)
    }
    scene.add(beams)

    // Floating stars.
    const starGeo = new THREE.ExtrudeGeometry(starShape(1, 0.45), {
      depth: 0.32,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.08,
      bevelSegments: 3,
    })
    starGeo.center()
    const colours = [BRAND.sun, BRAND.sun, BRAND.teal, BRAND.rose, BRAND.white]
    const mats = colours.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.35, roughness: 0.3, emissive: c, emissiveIntensity: 0.18 }),
    )
    const stars: THREE.Mesh[] = []
    const count = studio ? 0 : small ? 9 : 14
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(starGeo, mats[i % mats.length])
      // Keep the middle (where the words and the star portrait are) mostly clear.
      const x = rnd() > 0.25 ? 3 + rnd() * 6.5 : -9.5 + rnd() * 2
      m.position.set(x, rnd() * 9 - 4.5, -rnd() * 7 - 1)
      const s = 0.25 + rnd() * 0.5
      m.scale.setScalar(s)
      m.rotation.set(rnd() * 0.6, rnd() * Math.PI, rnd() * Math.PI)
      m.userData = { y: m.position.y, phase: rnd() * Math.PI * 2, spin: 0.2 + rnd() * 0.5 }
      stars.push(m)
      scene.add(m)
    }

    // Sparkles.
    const sparkleCount = studio ? 0 : small ? 160 : 320
    const pos = new Float32Array(sparkleCount * 3)
    for (let i = 0; i < sparkleCount; i++) {
      pos[i * 3] = (rnd() - 0.5) * 26
      pos[i * 3 + 1] = (rnd() - 0.5) * 14
      pos[i * 3 + 2] = -rnd() * 12
    }
    const sparkGeo = new THREE.BufferGeometry()
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const dot = dotTexture()
    const sparkMat = new THREE.PointsMaterial({
      size: 0.16,
      map: dot,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xfff1c9,
    })
    const sparkles = new THREE.Points(sparkGeo, sparkMat)
    scene.add(sparkles)

    // The child's star on a turning stand (studio only).
    let standee: Standee | null = null
    if (variant === 'studio' && anchor) {
      standee = createStandee()
      scene.add(standee.root)
      standeeRef.current = standee
      if (figureRef.current) {
        standee.setLook(figureRef.current.look)
        onReadyRef.current?.(true)
      }
      // The page draws the star's photocard behind it: no beams.
      beams.visible = false
    }

    // Confetti, reused for every burst.
    const N = small ? 110 : 180
    const confGeo = new THREE.PlaneGeometry(0.16, 0.28)
    const confMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true })
    const confetti = new THREE.InstancedMesh(confGeo, confMat, N)
    confetti.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    const colour = new THREE.Color()
    for (let i = 0; i < N; i++) confetti.setColorAt(i, colour.setHex(CONFETTI[i % CONFETTI.length]))
    const parts = Array.from({ length: N }, () => ({
      p: new THREE.Vector3(),
      v: new THREE.Vector3(),
      r: new THREE.Euler(),
      w: new THREE.Vector3(),
    }))
    let confettiLife = 0
    confetti.visible = false
    scene.add(confetti)
    const dummy = new THREE.Object3D()

    burstRef.current = () => {
      if (still) return
      confettiLife = 4
      confetti.visible = true
      for (const q of parts) {
        q.p.set((rnd() - 0.5) * 1.5, -1 + rnd(), 2 + rnd())
        const a = rnd() * Math.PI * 2
        const sp = 4 + rnd() * 6
        q.v.set(Math.cos(a) * sp * 0.6, 7 + rnd() * 6, Math.sin(a) * sp * 0.3)
        q.r.set(rnd() * 6, rnd() * 6, rnd() * 6)
        q.w.set(rnd() * 8 - 4, rnd() * 8 - 4, rnd() * 8 - 4)
      }
    }

    // Size, pointer and visibility.
    let baseZ = 14
    let push = 0 // 0..1: how far the camera has moved in for a dance
    const lookAt = new THREE.Vector3(0, 0, -2)
    const resize = () => {
      const w = el.clientWidth || 1
      const h = el.clientHeight || 1
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      // Narrow screens: pull back so the stars stay in frame.
      baseZ = w / h < 0.9 ? 19 : 14
      camera.position.z = baseZ
      camera.updateProjectionMatrix()
      fitStandee()
    }
    // Place and size the figure inside its spot on the card.
    function fitStandee() {
      const a = anchor?.current
      if (!standee || !a || !el) return
      const box = el.getBoundingClientRect()
      const r = a.getBoundingClientRect()
      if (!box.height || !r.height) return
      const dist = baseZ
      const viewH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist
      const perPx = viewH / box.height
      // The star stands on the bottom edge of the anchor. Tall hair and hats use the room above
      // it, and dances may lean out past the card's edges.
      const scale = (Math.min(r.height * 0.8, r.width * 1.12) * perPx) / STAR_H
      standee.root.scale.setScalar(scale)
      const cx = r.left + r.width / 2 - (box.left + box.width / 2)
      const feet = r.bottom - (box.top + box.height / 2)
      standee.root.position.set(cx * perPx, -feet * perPx, 0)
    }
    const anchorRo = new ResizeObserver(() => fitStandee())
    if (anchor?.current) anchorRo.observe(anchor.current)

    // Drag (or swipe) the figure to spin it.
    let dragX: number | null = null
    const onDown = (e: PointerEvent) => {
      if (!standee) return
      dragX = e.clientX
      standee.dragStart()
      ;(e.target as Element).setPointerCapture?.(e.pointerId)
    }
    const onMove = (e: PointerEvent) => {
      if (dragX == null || !standee) return
      standee.dragBy((e.clientX - dragX) * 0.012, timer.getElapsed())
      dragX = e.clientX
      if (!running && still) renderer.render(scene, camera)
    }
    const onUp = () => {
      dragX = null
      standee?.dragEnd()
    }
    const anchorEl = anchor?.current
    anchorEl?.addEventListener('pointerdown', onDown)
    anchorEl?.addEventListener('pointermove', onMove)
    anchorEl?.addEventListener('pointerup', onUp)
    anchorEl?.addEventListener('pointercancel', onUp)
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()

    const pointer = new THREE.Vector2()
    const onPointer = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1))
    }
    window.addEventListener('pointermove', onPointer, { passive: true })

    let visible = true
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible && !still) start()
    })
    io.observe(el)

    const cleanups: (() => void)[] = []
    const timer = new THREE.Timer()
    // Phones and the home page's backdrop draw at 30 fps; the studio star gets the full rate.
    let minFrame = variant === 'hero' || small ? 1000 / 30 : 0
    // Phones that can't keep up get a softer picture, then fewer frames, so taps stay quick.
    let slowFrames = 0
    const easeOff = (gap: number) => {
      if (!studio || gap > 1000) return // a pause (a hidden tab), not a slow frame
      slowFrames = gap > 55 ? slowFrames + (gap > 120 ? 3 : 1) : Math.max(0, slowFrames - 1)
      if (slowFrames < 6) return
      slowFrames = 0
      const ratio = renderer.getPixelRatio()
      if (ratio > 1) {
        renderer.setPixelRatio(ratio > 1.5 ? Math.min(1.25, ratio) : 1)
        resize()
      } else minFrame = 1000 / 12
    }
    let lastDraw = 0
    let raf = 0
    let running = false
    const frame = () => {
      const now = performance.now()
      if (now - lastDraw < minFrame - 2) {
        if (visible && !document.hidden && !still) raf = requestAnimationFrame(frame)
        else running = false
        return
      }
      if (lastDraw && minFrame < 1000 / 12) easeOff(now - lastDraw)
      lastDraw = now
      timer.update(now)
      const dt = Math.min(timer.getDelta(), 0.05)
      const t = timer.getElapsed()
      const sway = standee ? 0.35 : 1
      camera.position.x += (pointer.x * 1.2 * sway - camera.position.x) * 0.04
      camera.position.y += (pointer.y * 0.8 * sway - camera.position.y) * 0.04
      // Move in on the star while it dances, then ease back out.
      if (standee) {
        push += ((standee.isDancing() ? 1 : 0) - push) * Math.min(1, dt * 2.2)
        camera.position.z = baseZ * (1 - 0.03 * push)
        const target = standee.root.position
        lookAt.set(target.x * push * 0.6, target.y * push * 0.6 + (1 - push) * 0, -2 * (1 - push))
        camera.lookAt(lookAt)
      } else camera.lookAt(0, 0, -2)
      standee?.update(dt, t, still)
      glow.position.x += (pointer.x * 6 - glow.position.x) * 0.05
      glow.position.y += (pointer.y * 4 + 1 - glow.position.y) * 0.05

      beams.children.forEach((b, i) => {
        b.rotation.z = (b.userData.baseTilt as number) + Math.sin(t * 0.35 + i * 2) * 0.12
      })
      for (const s of stars) {
        const u = s.userData as { y: number; phase: number; spin: number }
        s.position.y = u.y + Math.sin(t * 0.6 + u.phase) * 0.35
        s.rotation.y += dt * u.spin
        s.rotation.x = Math.sin(t * 0.4 + u.phase) * 0.3
      }
      sparkles.rotation.y = Math.sin(t * 0.05) * 0.15
      sparkMat.opacity = 0.75 + Math.sin(t * 2.1) * 0.2

      if (confettiLife > 0) {
        confettiLife -= dt
        confMat.opacity = Math.min(1, confettiLife)
        parts.forEach((q, i) => {
          q.v.y -= 9.8 * dt
          q.v.multiplyScalar(0.985)
          q.p.addScaledVector(q.v, dt)
          q.r.x += q.w.x * dt
          q.r.y += q.w.y * dt
          q.r.z += q.w.z * dt
          dummy.position.copy(q.p)
          dummy.rotation.copy(q.r)
          dummy.updateMatrix()
          confetti.setMatrixAt(i, dummy.matrix)
        })
        confetti.instanceMatrix.needsUpdate = true
        if (confettiLife <= 0) confetti.visible = false
      }

      renderer.render(scene, camera)
      if (visible && !document.hidden && !still) raf = requestAnimationFrame(frame)
      else running = false
    }
    const start = () => {
      if (running) return
      running = true
      timer.update(performance.now())
      raf = requestAnimationFrame(frame)
    }
    const onVisibility = () => {
      if (!document.hidden && visible && !still) start()
    }
    document.addEventListener('visibilitychange', onVisibility)

    if (still) {
      timer.update(performance.now())
      renderer.render(scene, camera)
      // Re-draw the still frame when the picture arrives or the figure is dragged.
      const redraw = setInterval(() => {
        standee?.update(0, 0, true)
        renderer.render(scene, camera)
      }, 250)
      cleanups.push(() => clearInterval(redraw))
    } else start()

    return () => {
      cleanups.forEach((f) => f())
      anchorRo.disconnect()
      anchorEl?.removeEventListener('pointerdown', onDown)
      anchorEl?.removeEventListener('pointermove', onMove)
      anchorEl?.removeEventListener('pointerup', onUp)
      anchorEl?.removeEventListener('pointercancel', onUp)
      standee?.dispose()
      standeeRef.current = null
      onReadyRef.current?.(false)
      cancelAnimationFrame(raf)
      burstRef.current = null
      ro.disconnect()
      io.disconnect()
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', onVisibility)
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        const mat = m.material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
        else mat?.dispose()
      })
      dot.dispose()
      envTex?.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- set up once per stage; the figure updates below
  }, [variant])

  // A new look: rebuild the star.
  const figureKey = figure ? JSON.stringify(figure) : ''
  useEffect(() => {
    figureRef.current = figure
    const st = standeeRef.current
    if (!st || !figure) return
    st.setLook(figure.look)
    onReadyRef.current?.(true)
  }, [figureKey]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (hop !== lastHop.current) {
      lastHop.current = hop
      standeeRef.current?.hop()
    }
  }, [hop])

  useEffect(() => {
    if (dance && dance.n !== lastDance.current) {
      lastDance.current = dance.n
      standeeRef.current?.dance(dance.move)
    }
  }, [dance])

  useEffect(() => {
    if (burst !== lastBurst.current) {
      lastBurst.current = burst
      burstRef.current?.()
    }
  }, [burst])

  return <div ref={host} className={`stage3d stage3d-${variant}`} aria-hidden="true" />
}
