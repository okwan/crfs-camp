import * as THREE from 'three'

/** Card size in world units. The portrait is 200 x 240, so keep that shape. */
export const CARD_W = 2
export const CARD_H = 2.4
const DEPTH = 0.14
const RADIUS = 0.2

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r)
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h)
  s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  return s
}

/** A flat face of the card, with 0..1 UVs (ShapeGeometry gives raw coordinates). */
function face(w: number, h: number, r: number) {
  const g = new THREE.ShapeGeometry(roundedRect(w, h, r), 8)
  const pos = g.attributes.position
  const uv = new Float32Array(pos.count * 2)
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / w + 0.5
    uv[i * 2 + 1] = pos.getY(i) / h + 0.5
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return g
}

function starPath(g: CanvasRenderingContext2D, cx: number, cy: number, outer: number, inner: number) {
  g.beginPath()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = (Math.PI / 5) * i - Math.PI / 2
    g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
  }
  g.closePath()
}

/** The back of the card: a CRFS "star card" with the child's name. */
function backCanvas(name: string) {
  const c = document.createElement('canvas')
  c.width = 400
  c.height = 480
  const g = c.getContext('2d')!
  const grd = g.createLinearGradient(0, 0, 0, 480)
  grd.addColorStop(0, '#164b5c')
  grd.addColorStop(1, '#0a2a34')
  g.fillStyle = grd
  g.fillRect(0, 0, 400, 480)
  g.strokeStyle = 'rgba(254,201,107,0.5)'
  g.lineWidth = 6
  g.strokeRect(22, 22, 356, 436)
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(255,255,255,${0.2 + ((i * 37) % 10) / 20})`
    g.beginPath()
    g.arc((i * 97) % 400, (i * 61) % 480, 1.5 + (i % 3), 0, Math.PI * 2)
    g.fill()
  }
  starPath(g, 200, 210, 110, 48)
  g.fillStyle = '#fec96b'
  g.fill()
  g.lineWidth = 8
  g.strokeStyle = '#d9a63c'
  g.stroke()
  g.fillStyle = '#ffffff'
  g.textAlign = 'center'
  g.font = '800 34px system-ui, sans-serif'
  g.fillText('BUILD-A-STAR', 200, 380)
  g.font = '600 26px system-ui, sans-serif'
  g.fillStyle = '#fec96b'
  if (name) g.fillText(name, 200, 420)
  return c
}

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

/** Turns an inline SVG (as markup) into a canvas, for use as a texture. */
export function rasterizeSvg(svg: string, width = 500, height = 600): Promise<HTMLCanvasElement> {
  let markup = svg.includes('xmlns=') ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')
  // Give the picture a real size, or some browsers draw it at 0 x 0.
  if (!/<svg[^>]*\swidth=/.test(markup)) markup = markup.replace('<svg', `<svg width="${width}" height="${height}"`)
  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }))
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = width
      c.height = height
      c.getContext('2d')!.drawImage(img, 0, 0, width, height)
      URL.revokeObjectURL(url)
      resolve(c)
    }
    img.onerror = (e) => {
      URL.revokeObjectURL(url)
      reject(e)
    }
    img.src = url
  })
}

export type Standee = ReturnType<typeof createStandee>

/**
 * The child's star as a stand-up card on a turning pedestal: their portrait on the front,
 * a CRFS star card on the back, a gold edge, and a sparkle ring around the base.
 */
export function createStandee(sparkleTexture: THREE.Texture) {
  const root = new THREE.Group()
  const turn = new THREE.Group() // spins
  const card = new THREE.Group() // hops
  root.add(turn)
  turn.add(card)

  // Card: gold edge, portrait front, branded back.
  const edgeGeo = new THREE.ExtrudeGeometry(roundedRect(CARD_W + 0.12, CARD_H + 0.12, RADIUS + 0.04), {
    depth: DEPTH,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 8,
  })
  edgeGeo.translate(0, 0, -DEPTH / 2)
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xfec96b, metalness: 0.65, roughness: 0.28, emissive: 0x5a3a00, emissiveIntensity: 0.25 })
  card.add(new THREE.Mesh(edgeGeo, edgeMat))

  const faceGeo = face(CARD_W, CARD_H, RADIUS)
  // Texture sizes are fixed once uploaded, so each texture keeps one canvas and we draw into it.
  const frontCanvas = document.createElement('canvas')
  frontCanvas.width = 500
  frontCanvas.height = 600
  const frontTex = new THREE.CanvasTexture(frontCanvas)
  frontTex.colorSpace = THREE.SRGBColorSpace
  frontTex.anisotropy = 4
  const frontMat = new THREE.MeshBasicMaterial({ map: frontTex, transparent: true, opacity: 0 })
  const front = new THREE.Mesh(faceGeo, frontMat)
  front.position.z = DEPTH / 2 + 0.035
  card.add(front)

  const backCan = backCanvas('')
  const backTex = new THREE.CanvasTexture(backCan)
  backTex.colorSpace = THREE.SRGBColorSpace
  const backMat = new THREE.MeshBasicMaterial({ map: backTex })
  const back = new THREE.Mesh(faceGeo, backMat)
  back.rotation.y = Math.PI
  back.position.z = -DEPTH / 2 - 0.035
  card.add(back)

  // Pedestal.
  const baseY = -CARD_H / 2 - 0.12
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
    new THREE.MeshStandardMaterial({ color: 0xfec96b, metalness: 0.7, roughness: 0.25, emissive: 0x5a3a00, emissiveIntensity: 0.4 }),
  )
  rim.rotation.x = Math.PI / 2
  pedestal.add(rim)
  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(1.0, 1.0, 0.04, 48),
    new THREE.MeshStandardMaterial({ color: 0x3fa9cc, metalness: 0.2, roughness: 0.35, emissive: 0x1d6b86, emissiveIntensity: 0.35 }),
  )
  top.position.y = 0.01
  turn.add(top) // the top turns with the card
  top.position.y = baseY + 0.01

  const plateCan = plateCanvas('★')
  const plateTex = new THREE.CanvasTexture(plateCan)
  plateTex.colorSpace = THREE.SRGBColorSpace
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.2), new THREE.MeshBasicMaterial({ map: plateTex }))
  plate.position.set(0, -0.17, 1.09)
  plate.rotation.x = -0.08
  pedestal.add(plate)

  // Glow pool and sparkle ring.
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(1.7, 48),
    new THREE.MeshBasicMaterial({ map: sparkleTexture, color: 0xfec96b, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }),
  )
  pool.rotation.x = -Math.PI / 2
  pool.position.y = 0.03
  pedestal.add(pool)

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
  pedestal.add(ring)

  // Motion state.
  let angle = 0 // where the turntable is
  let velocity = 0 // from dragging
  let dragging = false
  let spinLeft = 0 // radians left of a celebration spin
  let hopT = 1 // 0..1 through a hop
  let fadeIn = 0
  let lastDragAt = -10

  return {
    root,
    /** Height of the card plus pedestal, for framing. */
    height: CARD_H + 0.75,
    async setPortrait(svg: string) {
      try {
        const canvas = await rasterizeSvg(svg)
        const g = frontCanvas.getContext('2d')!
        g.clearRect(0, 0, frontCanvas.width, frontCanvas.height)
        g.drawImage(canvas, 0, 0, frontCanvas.width, frontCanvas.height)
        frontTex.needsUpdate = true
        fadeIn = Math.max(fadeIn, 0.001)
      } catch {
        // keep the last picture
      }
    },
    setName(name: string) {
      plateCan.getContext('2d')!.drawImage(plateCanvas(name || '★'), 0, 0)
      plateTex.needsUpdate = true
      backCan.getContext('2d')!.drawImage(backCanvas(name), 0, 0)
      backTex.needsUpdate = true
    },
    hop() {
      hopT = 0
    },
    spin() {
      spinLeft = Math.PI * 2
      hopT = 0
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
      if (fadeIn > 0 && fadeIn < 1) {
        fadeIn = Math.min(1, fadeIn + dt * 3)
        frontMat.opacity = fadeIn
      }
      if (still) {
        frontMat.opacity = fadeIn > 0 ? 1 : 0
        turn.rotation.y = angle
        return
      }
      if (spinLeft > 0) {
        const step = Math.min(spinLeft, dt * Math.max(4, spinLeft * 3.2))
        angle += step
        spinLeft -= step
      } else if (!dragging) {
        // Momentum from a swipe, then drift back to facing the front with a gentle sway.
        angle += velocity * dt
        velocity *= Math.pow(0.04, dt)
        if (Math.abs(velocity) < 0.3 && t - lastDragAt > 1.2) {
          const home = Math.round(angle / (Math.PI * 2)) * Math.PI * 2 + Math.sin(t * 0.7) * 0.28
          angle += (home - angle) * Math.min(1, dt * 2.2)
        }
      }
      turn.rotation.y = angle

      if (hopT < 1) {
        hopT = Math.min(1, hopT + dt * 2.6)
        const h = Math.sin(hopT * Math.PI)
        card.position.y = h * 0.35
        card.scale.set(1 + h * 0.04, 1 - h * 0.03 + Math.max(0, Math.sin(hopT * Math.PI * 2)) * 0.03, 1)
      } else {
        card.position.y = Math.sin(t * 1.6) * 0.04
        card.scale.set(1, 1, 1)
      }
      ring.rotation.y = -t * 0.35
      ringMat.opacity = 0.65 + Math.sin(t * 2.4) * 0.25
      ;(pool.material as THREE.MeshBasicMaterial).opacity = 0.45 + Math.sin(t * 1.3) * 0.1
    },
    dispose() {
      root.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        const mat = m.material as THREE.Material | undefined
        mat?.dispose()
      })
      frontTex.dispose()
      backTex.dispose()
      plateTex.dispose()
    },
  }
}
