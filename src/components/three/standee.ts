import * as THREE from 'three'

import { buildCharacter, JOINTS, type Character, type Look } from './character'
import { danceFor, idle, REST, type Pose } from './dances'
import { hasKid, kidAssets, loadKidAssets, wearKid } from './kidBody'

/** The figure's framing box in world units (the studio fits it to the page). */
export const CARD_W = 2
export const CARD_H = 2.4

/** The pedestal's name plate. */
function plateCanvas(text: string) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 96
  const g = c.getContext('2d')!
  g.fillStyle = '#fec96b'
  g.fillRect(0, 0, 512, 96)
  g.fillStyle = '#0a2a34'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = '800 46px system-ui, sans-serif'
  g.fillText(text.slice(0, 18), 256, 50)
  return c
}

export type Standee = ReturnType<typeof createStandee>

/**
 * The child's star as a 3D character on a turning pedestal, with a sparkle ring
 * around the base. It idles, hops when something changes, and dances on cue.
 */
export function createStandee(sparkleTexture: THREE.Texture) {
  const root = new THREE.Group()
  const turn = new THREE.Group() // spins
  const card = new THREE.Group() // hops
  root.add(turn)
  turn.add(card)
  const baseY = -CARD_H / 2 - 0.12
  card.position.y = baseY + 0.03

  let character: Character | null = null
  let disposed = false
  /** The look asked for last; a model that finishes loading late only shows if still wanted. */
  let wanted: Look | null = null
  /** Set if the kid models can't load: the code-built star shows instead. */
  let noKids = false
  const body = { lift: 0, drop: 0, side: 0, slide: 0, turn: 0 }
  let dance: { d: ReturnType<typeof danceFor>; start: number } | null = null
  let nextBlink = 2
  let heartT = -1

  // Pedestal.
  const pedestal = new THREE.Group()
  pedestal.position.y = baseY
  root.add(pedestal)
  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(1.0, 1.1, 0.34, 48),
    new THREE.MeshStandardMaterial({ color: 0x0f3946, metalness: 0.3, roughness: 0.5 }),
  )
  drum.position.y = -0.17
  pedestal.add(drum)
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(1.01, 0.045, 12, 64),
    new THREE.MeshStandardMaterial({
      color: 0xfec96b,
      metalness: 0.7,
      roughness: 0.25,
      emissive: 0x5a3a00,
      emissiveIntensity: 0.4,
    }),
  )
  rim.rotation.x = Math.PI / 2
  pedestal.add(rim)
  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(1.0, 1.0, 0.04, 48),
    new THREE.MeshStandardMaterial({ color: 0x1c4652, metalness: 0.1, roughness: 0.7 }),
  )
  pedestal.add(top) // a plain, still floor
  top.position.y = 0.01

  const plateCan = plateCanvas('★')
  const plateTex = new THREE.CanvasTexture(plateCan)
  plateTex.colorSpace = THREE.SRGBColorSpace
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 0.2),
    new THREE.MeshBasicMaterial({ map: plateTex }),
  )
  plate.position.set(0, -0.17, 1.09)
  plate.rotation.x = -0.08
  pedestal.add(plate)

  // Glow pool and sparkle ring.
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(1.7, 48),
    new THREE.MeshBasicMaterial({
      map: sparkleTexture,
      color: 0xfec96b,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  pool.rotation.x = -Math.PI / 2
  pool.position.y = 0.03

  // A soft contact shadow under the star's feet.
  const shadowCan = document.createElement('canvas')
  shadowCan.width = shadowCan.height = 128
  {
    const g = shadowCan.getContext('2d')!
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grd.addColorStop(0, 'rgba(0,10,20,0.7)')
    grd.addColorStop(0.5, 'rgba(0,10,20,0.35)')
    grd.addColorStop(1, 'rgba(0,10,20,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 128, 128)
  }
  const shadowTex = new THREE.CanvasTexture(shadowCan)
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 0.9),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.04
  pedestal.add(shadow)

  const RING = 90
  const ringPos = new Float32Array(RING * 3)
  for (let i = 0; i < RING; i++) {
    const a = (i / RING) * Math.PI * 2
    const r = 1.25 + Math.sin(i * 7.3) * 0.1
    ringPos[i * 3] = Math.cos(a) * r
    ringPos[i * 3 + 1] = 0.15 + Math.abs(Math.sin(i * 3.1)) * 0.5
    ringPos[i * 3 + 2] = Math.sin(a) * r
  }
  const ringGeo = new THREE.BufferGeometry()
  ringGeo.setAttribute('position', new THREE.BufferAttribute(ringPos, 3))
  const ringMat = new THREE.PointsMaterial({
    size: 0.14,
    map: sparkleTexture,
    color: 0xfff1c9,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const ring = new THREE.Points(ringGeo, ringMat)

  // Motion state.
  let angle = 0 // where the turntable is
  let velocity = 0 // from dragging
  let dragging = false
  let hopT = 1 // 0..1 through a hop
  let lastDragAt = -10
  let clock = 0

  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

  function applyPose(dt: number, t: number, still: boolean) {
    const c = character
    if (!c) return
    let target: Pose
    if (dance) {
      const p = (t - dance.start) / dance.d.length
      if (p >= 1) {
        dance = null
        body.turn = wrap(body.turn)
        const center = c.joints.center.rotation
        center.z = wrap(center.z)
        target = idle(t, c.look.performerType, c.hasMic)
      } else target = dance.d.pose(p, t, c.hasMic)
      if (dance?.d.heartAt != null && heartT < 0 && p >= dance.d.heartAt) heartT = 0
    } else target = idle(t, c.look.performerType, c.hasMic)
    const k = still ? 1 : 1 - Math.exp(-dt * 16)
    for (const name of JOINTS) {
      const v = target[name] ?? REST[name]
      const r = c.joints[name].rotation
      r.x += (v[0] - r.x) * k
      r.y += (v[1] - r.y) * k
      r.z += (v[2] - r.z) * k
    }
    for (const key of ['lift', 'drop', 'side', 'slide', 'turn'] as const)
      body[key] += ((target[key] ?? 0) - body[key]) * k
    c.joints.center.position.y = c.centerY - body.drop
    c.root.position.set(body.side, body.lift, body.slide)
    shadow.position.x = body.side
    shadow.position.z = body.slide + 0.04
    const sc = 1 / (1 + body.lift * 2.5)
    shadow.scale.set(sc, sc, 1)
    c.root.rotation.y = body.turn
    c.sync?.()

    // Blinks and winks.
    const wink = dance?.d.wink
    const p = dance ? (t - dance.start) / dance.d.length : 0
    const winking = !!wink && p > wink[0] && p < wink[1]
    if (t > nextBlink + 0.13) nextBlink = t + 2 + Math.random() * 3
    const blink = t > nextBlink && t < nextBlink + 0.13
    c.parts.eyes.forEach((e, i) => {
      const shut = blink || (winking && i === 0)
      e.scale.y += ((shut ? 0.12 : 1) - e.scale.y) * (still ? 1 : 0.5)
    })

    // Hair, skirt and effects.
    const swing = Math.sin(t * 3.2) * 0.08
    if (c.parts.tail) c.parts.tail.rotation.z = swing + c.joints.hips.rotation.z * -2
    c.parts.sways.forEach(
      (o, i) => (o.rotation.z = (o.userData.z0 ??= o.rotation.z) + Math.sin(t * 2.6 + i) * 0.05),
    )
    if (c.parts.skirt) c.parts.skirt.rotation.y += dt * (dance ? 6 : 0.4)
    c.parts.floaters.forEach((f) => {
      const a = f.a + t * f.speed
      f.s.position.set(
        Math.cos(a) * f.r,
        f.y + Math.sin(t * 1.3 + f.a) * 0.15,
        Math.sin(a) * f.r * 0.6,
      )
    })
    if (c.parts.sequin)
      (c.parts.outfitMat as THREE.MeshStandardMaterial).emissiveIntensity =
        0.12 + Math.max(0, Math.sin(t * 5)) * 0.25
    c.parts.aura.material.opacity = c.parts.glow * (0.6 + Math.sin(t * 2) * 0.15)
    const heart = c.parts.heart
    if (heartT >= 0) {
      heartT += dt
      heart.visible = heartT < 1.4
      const hand = new THREE.Vector3()
      c.joints.rHand.getWorldPosition(hand)
      c.root.worldToLocal(hand)
      heart.position.set(hand.x, hand.y + 0.15 + heartT * 0.5, hand.z + 0.1)
      const s = Math.min(1, heartT * 5) * 0.45 * (1 + Math.sin(heartT * 12) * 0.08)
      heart.scale.set(s, s, 1)
      heart.material.opacity = Math.min(1, (1.4 - heartT) * 2)
      if (heartT > 1.4) heartT = -1
    }
  }

  const api = {
    root,
    /** Height of the star plus pedestal, for framing. */
    height: CARD_H + 0.75,
    setLook(look: Look) {
      wanted = look
      if (!noKids && !hasKid(look)) {
        // Fetch just this kid (the current one stays on stage meanwhile).
        loadKidAssets(look)
          .then(() => {
            if (!disposed && wanted === look) api.setLook(look)
          })
          .catch(() => {
            noKids = true
            if (!disposed && wanted === look) api.setLook(look)
          })
        return
      }
      const old = character
      if (!noKids) {
        const c = buildCharacter(look, { bodyless: true })
        character = wearKid(c, c.look, kidAssets())
      } else character = buildCharacter(look)
      character.root.scale.setScalar(1.15)
      card.add(character.root)
      if (old) {
        // Keep the pose going so a change doesn't snap.
        for (const name of JOINTS) character.joints[name].rotation.copy(old.joints[name].rotation)
        card.remove(old.root)
        // Dispose after the new star has been drawn: disposing first would free the shared
        // shader programs and make the browser compile them all again (a visible hitch).
        setTimeout(() => old.dispose(), 400)
      }
      applyPose(0, clock, true)
    },
    setName(name: string) {
      plateCan.getContext('2d')!.drawImage(plateCanvas(name || '★'), 0, 0)
      plateTex.needsUpdate = true
    },
    hop() {
      hopT = 0
    },
    isDancing: () => dance !== null,
    /** Plays a move, by its id from MOVES. */
    dance(move: string) {
      dance = { d: danceFor(move), start: clock }
      heartT = -1
    },
    dragStart() {
      dragging = true
      velocity = 0
    },
    dragBy(dx: number, now: number) {
      angle += dx
      velocity = dx * 60
      lastDragAt = now
    },
    dragEnd() {
      dragging = false
    },
    update(dt: number, t: number, still: boolean) {
      clock = t
      if (still) {
        turn.rotation.y = angle
        applyPose(0, 0, true)
        return
      }
      if (!dragging) {
        // Momentum from a swipe, then drift back to facing the front with a gentle sway.
        angle += velocity * dt
        velocity *= Math.pow(0.04, dt)
        if (Math.abs(velocity) < 0.3 && t - lastDragAt > 1.2) {
          const home = Math.round(angle / (Math.PI * 2)) * Math.PI * 2 + Math.sin(t * 0.5) * 0.22
          angle += (home - angle) * Math.min(1, dt * 2.2)
        }
      }
      turn.rotation.y = angle

      if (hopT < 1) {
        hopT = Math.min(1, hopT + dt * 2.6)
        const h = Math.sin(hopT * Math.PI)
        card.position.y = baseY + 0.03 + h * 0.3
        card.scale.set(
          1 + h * 0.04,
          1 - h * 0.03 + Math.max(0, Math.sin(hopT * Math.PI * 2)) * 0.03,
          1,
        )
      } else {
        card.position.y = baseY + 0.03
        card.scale.set(1, 1, 1)
      }
      applyPose(dt, t, false)
      ring.rotation.y = -t * 0.35
      ringMat.opacity = 0.65 + Math.sin(t * 2.4) * 0.25
      ;(pool.material as THREE.MeshBasicMaterial).opacity = 0.45 + Math.sin(t * 1.3) * 0.1
    },
    dispose() {
      disposed = true
      character?.dispose()
      root.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        // The kid's body carries two materials (clothes and pattern), so this can be a list.
        const mats = m.material as THREE.Material | THREE.Material[] | undefined
        for (const mat of Array.isArray(mats) ? mats : mats ? [mats] : []) mat.dispose()
      })
      plateTex.dispose()
      shadowTex.dispose()
    },
  }
  return api
}
