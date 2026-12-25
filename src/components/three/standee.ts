import * as THREE from 'three'

import { buildCharacter, JOINTS, type Character, type Look } from './character'
import { advance, again, danceFor, idle, JUMP, REST, stride, type Going, type Pose } from './dances'
import { hasIdol, loadIdol, wearIdol } from './idolBody'

/** Height of a star without big hair or a hat, in world units (the studio fits it to the card). */
export const STAR_H = 1.7

export type Standee = ReturnType<typeof createStandee>

/**
 * The child's star as a 3D character standing at the origin, with a soft shadow at its feet.
 * It idles, turns with a drag, hops when something changes, and dances on cue.
 */
export function createStandee() {
  const root = new THREE.Group()
  const turn = new THREE.Group() // spins
  const card = new THREE.Group() // hops
  root.add(turn)
  turn.add(card)

  let character: Character | null = null
  let disposed = false
  /** The look asked for last; a model that finishes loading late only shows if still wanted. */
  let wanted: Look | null = null
  /** Set if the models can't load: the code-built star shows instead. */
  let noModels = false
  const body = { lift: 0, drop: 0, side: 0, slide: 0, turn: 0 }
  let dance: (Going & { loop: boolean }) | null = null
  /** Beats of music so far, or null when it's quiet. */
  let beat: number | null = null
  /** Set while a child walks the star around (play mode): where it faces, how fast it goes, how high it is. */
  let led: { face: number; speed: number; air: number } | null = null
  let steps = 0
  let nextBlink = 2
  let heartT = -1

  // A soft contact shadow under the star's feet.
  const shadowCan = document.createElement('canvas')
  shadowCan.width = shadowCan.height = 128
  {
    const g = shadowCan.getContext('2d')!
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grd.addColorStop(0, 'rgba(60,35,95,0.6)')
    grd.addColorStop(0.5, 'rgba(60,35,95,0.28)')
    grd.addColorStop(1, 'rgba(60,35,95,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 128, 128)
  }
  const shadowTex = new THREE.CanvasTexture(shadowCan)
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 1.3),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  root.add(shadow)

  // Motion state.
  let angle = 0 // where the turntable is
  let velocity = 0 // from dragging
  let dragging = false
  let hopT = 1 // 0..1 through a hop
  let lastDragAt = -10
  let clock = 0

  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

  /** A dance can end several turns round; count that as facing front instead of spinning back. */
  function unwind(c: Character) {
    body.turn = wrap(body.turn)
    const center = c.joints.center.rotation
    center.z = wrap(center.z)
  }

  function applyPose(dt: number, t: number, still: boolean) {
    const c = character
    if (!c) return
    let target: Pose
    if (dance) {
      advance(dance, dt, beat)
      if (dance.p >= 1) {
        if (dance.loop) again(dance)
        else dance = null
        unwind(c)
      }
      target = dance ? dance.d.pose(dance.p, t, c.hasMic) : idle(t, c.look.performerType, c.hasMic)
      if (dance?.d.heartAt != null && heartT < 0 && dance.p >= dance.d.heartAt) heartT = 0
    } else if (led && led.air > 0.02) target = JUMP
    else if (led && led.speed > 0.05) {
      steps += dt * (4 + led.speed * 9)
      target = stride(steps, led.speed, c.hasMic)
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
    const sc = 1 / (1 + (body.lift + (led?.air ?? 0)) * 2.5)
    shadow.scale.set(sc, sc, 1)
    c.root.rotation.y = body.turn

    // Blinks and winks.
    const wink = dance?.d.wink
    const p = dance?.p ?? 0
    const winking = !!wink && p > wink[0] && p < wink[1]
    if (t > nextBlink + 0.13) nextBlink = t + 2 + Math.random() * 3
    const blink = t > nextBlink && t < nextBlink + 0.13
    c.setLids?.(blink ? 'both' : winking ? 'left' : 'open')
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
        -0.5 + Math.sin(a) * 0.25, // always behind the star, never across its face
      )
    })
    if (c.parts.sequin)
      c.parts.outfitMat.emissiveIntensity =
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
    setLook(look: Look) {
      wanted = look
      if (!noModels && !hasIdol(look)) {
        // Fetch just what this star wears (the current one stays on stage meanwhile).
        loadIdol(look)
          .then(() => {
            if (!disposed && wanted === look) api.setLook(look)
          })
          .catch(() => {
            noModels = true
            if (!disposed && wanted === look) api.setLook(look)
          })
        return
      }
      const old = character
      if (!noModels) {
        const c = buildCharacter(look, { bodyless: true })
        character = wearIdol(c, c.look)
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
    hop() {
      hopT = 0
    },
    isDancing: () => dance !== null,
    /** Plays a move, by its id from MOVES. */
    dance(move: string, loop = false) {
      if (character) unwind(character)
      dance = { d: danceFor(move), p: 0, from: null, loop }
      heartT = -1
    },
    stopDance() {
      if (dance && character) unwind(character)
      dance = null
    },
    /** Play mode: dance to the music. `beats` counts up as it plays; null when it's quiet. */
    keepTime(beats: number | null) {
      beat = beats
    },
    /** Play mode: face this way, walk at this speed (0 to 1) and stand this high off the floor. */
    lead(face: number, speed: number, air: number) {
      led = { face, speed, air }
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
      if (led) angle += wrap(led.face - angle) * (1 - Math.exp(-dt * 12))
      else if (!dragging) {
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
        card.position.y = h * 0.3
        card.scale.set(
          1 + h * 0.04,
          1 - h * 0.03 + Math.max(0, Math.sin(hopT * Math.PI * 2)) * 0.03,
          1,
        )
      } else {
        card.position.y = led?.air ?? 0
        card.scale.set(1, 1, 1)
      }
      applyPose(dt, t, false)
    },
    dispose() {
      disposed = true
      character?.dispose()
      root.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        const mats = m.material as THREE.Material | THREE.Material[] | undefined
        for (const mat of Array.isArray(mats) ? mats : mats ? [mats] : []) mat.dispose()
      })
      shadowTex.dispose()
    },
  }
  return api
}
